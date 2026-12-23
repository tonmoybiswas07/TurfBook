import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import {
  fetchCsrf,
  loginAs,
  postWithCsrf,
  startTestApp,
  type TestAgent,
} from "./helpers.js";
import {
  dateKeyOffset,
  patchWithCsrf,
} from "./bookingTestUtils.js";
import {
  createTestUser,
  insertTurf,
  type TestUser,
} from "./turfTestUtils.js";

const ctx = await startTestApp();
after(async () => {
  await ctx.close();
});

const { app, models } = ctx;
const { Slot, Booking } = models;

let ownerA: TestUser;
let ownerB: TestUser;
let admin: TestUser;
let player1: TestUser;
let player2: TestUser;
let ownerAAgent: TestAgent;
let ownerBAgent: TestAgent;
let adminAgent: TestAgent;
let player1Agent: TestAgent;
let player2Agent: TestAgent;
let ownerACsrf: string;
let ownerBCsrf: string;
let adminCsrf: string;
let player1Csrf: string;
let player2Csrf: string;

before(async () => {
  ownerA = await createTestUser(ctx, {
    email: "owner-a@bookings.test",
    role: "owner",
    name: "Booking Owner A",
  });
  ownerB = await createTestUser(ctx, {
    email: "owner-b@bookings.test",
    role: "owner",
    name: "Booking Owner B",
  });
  admin = await createTestUser(ctx, {
    email: "admin@bookings.test",
    role: "admin",
    name: "Booking Admin",
  });
  player1 = await createTestUser(ctx, {
    email: "player1@bookings.test",
    role: "player",
    name: "Player One",
  });
  player2 = await createTestUser(ctx, {
    email: "player2@bookings.test",
    role: "player",
    name: "Player Two",
  });

  ({ agent: ownerAAgent, csrfToken: ownerACsrf } = await loginAs(app, ownerA.email));
  ({ agent: ownerBAgent, csrfToken: ownerBCsrf } = await loginAs(app, ownerB.email));
  ({ agent: adminAgent, csrfToken: adminCsrf } = await loginAs(app, admin.email));
  ({ agent: player1Agent, csrfToken: player1Csrf } = await loginAs(app, player1.email));
  ({ agent: player2Agent, csrfToken: player2Csrf } = await loginAs(app, player2.email));
});

let turfCounter = 0;

async function createTurf(ownerId: string, overrides: Record<string, unknown> = {}) {
  turfCounter += 1;
  return insertTurf(ctx, ownerId, {
    name: `Booking Turf ${turfCounter}`,
    pricePerHour: 1200,
    openTime: "06:00",
    closeTime: "23:00",
    ...overrides,
  });
}

async function createSlot(
  turfId: string | { toString(): string },
  overrides: Record<string, unknown> = {},
) {
  return Slot.create({
    turf: String(turfId),
    date: new Date(`${dateKeyOffset(3)}T00:00:00.000Z`),
    startTime: "07:00",
    endTime: "08:00",
    price: 1000,
    status: "available",
    ...overrides,
  });
}

function bookSlot(
  agent: TestAgent,
  csrfToken: string,
  slotId: string | { toString(): string },
  extra: Record<string, unknown> = {},
) {
  return postWithCsrf(
    agent,
    "/api/bookings",
    { slotId: String(slotId), ...extra },
    csrfToken,
  );
}

async function bookOrFail(
  agent: TestAgent,
  csrfToken: string,
  slotId: string | { toString(): string },
): Promise<Record<string, unknown>> {
  const res = await bookSlot(agent, csrfToken, slotId);
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.data.booking as Record<string, unknown>;
}

async function slotStatus(slotId: string): Promise<string | undefined> {
  const slot = await Slot.findById(slotId);
  return slot?.status;
}

// ---------------------------------------------------------------------------
// Successful booking and server-side pricing
// ---------------------------------------------------------------------------

test("player books an available slot with server-calculated price and pending status", async () => {
  const turf = await createTurf(ownerA.id, { pricePerHour: 1200 });
  const slot = await createSlot(turf._id, {
    price: 1350,
    startTime: "18:00",
    endTime: "19:00",
  });
  const date = dateKeyOffset(3);

  const res = await bookSlot(player1Agent, player1Csrf, slot._id.toString());
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.equal(res.body.success, true);

  const booking = res.body.data.booking as Record<string, unknown>;
  assert.match(booking.id as string, /^[0-9a-f]{24}$/);
  assert.equal(booking.status, "pending");
  // The slot price (1350) wins over the turf's default hourly price (1200).
  assert.equal(booking.totalAmount, 1350);
  assert.equal(booking.currency, "INR");
  assert.equal(booking.cancelledAt, null);
  assert.ok(!("__v" in booking));

  assert.deepEqual(booking.user, {
    id: player1.id,
    name: player1.name,
    email: player1.email,
  });
  assert.ok(!("passwordHash" in (booking.user as object)));

  const bookingTurf = booking.turf as Record<string, unknown>;
  assert.equal(bookingTurf.id, turf._id.toString());
  assert.equal(bookingTurf.name, turf.name);
  assert.deepEqual(bookingTurf.owner, { id: ownerA.id, name: ownerA.name });
  assert.equal((bookingTurf.address as { city: string }).city, "Pune");
  assert.ok(Array.isArray(bookingTurf.images));

  const bookingSlot = booking.slot as Record<string, unknown>;
  assert.equal(bookingSlot.id, slot._id.toString());
  assert.equal(bookingSlot.date, date);
  assert.equal(bookingSlot.startTime, "18:00");
  assert.equal(bookingSlot.endTime, "19:00");
  assert.equal(bookingSlot.price, 1350);
  assert.equal(bookingSlot.status, "booked");

  // The slot is now marked as booked and is hidden from public availability.
  assert.equal(await slotStatus(slot._id.toString()), "booked");
  const publicSlots = await request(app)
    .get(`/api/turfs/${turf._id}/slots?date=${date}`)
    .expect(200);
  assert.deepEqual(publicSlots.body.data.slots, []);

  // Price / user / owner / status can never be supplied by the client.
  const secondSlot = await createSlot(turf._id, {
    startTime: "20:00",
    endTime: "21:00",
  });
  const tamperedBodies = [
    { price: 1 },
    { totalAmount: 1 },
    { userId: player2.id },
    { user: player2.id },
    { ownerId: ownerB.id },
    { status: "approved" },
    { currency: "USD" },
  ];
  for (const extra of tamperedBodies) {
    const tampered = await bookSlot(
      player2Agent,
      player2Csrf,
      secondSlot._id.toString(),
      extra,
    );
    assert.equal(tampered.status, 400, JSON.stringify(extra));
    assert.equal(tampered.body.success, false);
  }
  assert.equal(await slotStatus(secondSlot._id.toString()), "available");
  assert.equal(await Booking.countDocuments({ slot: secondSlot._id }), 0);

  // Now let player 2 book the second slot cleanly to prove it still works.
  const clean = await bookOrFail(player2Agent, player2Csrf, secondSlot._id.toString());
  assert.equal(clean.totalAmount, 1000);
  assert.equal(clean.user && (clean.user as { id: string }).id, player2.id);
});

test("booking rejects unavailable slots, inactive turfs, past dates and bad input", async () => {
  const turf = await createTurf(ownerA.id);

  const blocked = await createSlot(turf._id, { status: "blocked" });
  const blockedRes = await bookSlot(player1Agent, player1Csrf, blocked._id.toString());
  assert.equal(blockedRes.status, 409);
  assert.match(blockedRes.body.message, /no longer available/i);

  const inactiveTurf = await createTurf(ownerA.id, { isActive: false });
  const inactiveSlot = await createSlot(inactiveTurf._id);
  const inactiveRes = await bookSlot(
    player1Agent,
    player1Csrf,
    inactiveSlot._id.toString(),
  );
  assert.equal(inactiveRes.status, 409);
  assert.match(inactiveRes.body.message, /not currently accepting bookings/i);

  const pastSlot = await createSlot(turf._id, {
    date: new Date(`${dateKeyOffset(-2)}T00:00:00.000Z`),
  });
  const pastRes = await bookSlot(player1Agent, player1Csrf, pastSlot._id.toString());
  assert.equal(pastRes.status, 400);
  assert.match(pastRes.body.message, /past dates/i);
  assert.equal(await slotStatus(pastSlot._id.toString()), "available");

  // Invalid and missing slot ids.
  const badId = await bookSlot(player1Agent, player1Csrf, "not-an-id");
  assert.equal(badId.status, 400);
  assert.equal(badId.body.success, false);

  const missingId = await bookSlot(
    player1Agent,
    player1Csrf,
    "64b7f1c2a1b2c3d4e5f60718",
  );
  assert.equal(missingId.status, 404);

  // Guests, owners and admins cannot create bookings.
  const guest = request.agent(app);
  const guestCsrf = await fetchCsrf(guest);
  const available = await createSlot(turf._id, {
    startTime: "09:00",
    endTime: "10:00",
  });
  const availableId = available._id.toString();

  assert.equal((await bookSlot(guest, guestCsrf, availableId)).status, 401);
  assert.equal((await bookSlot(ownerAAgent, ownerACsrf, availableId)).status, 403);
  assert.equal((await bookSlot(ownerBAgent, ownerBCsrf, availableId)).status, 403);
  assert.equal((await bookSlot(adminAgent, adminCsrf, availableId)).status, 403);

  // CSRF is still required on the booking endpoint.
  const noCsrf = await player1Agent
    .post("/api/bookings")
    .send({ slotId: availableId });
  assert.equal(noCsrf.status, 403);

  // None of the rejected attempts touched the slot.
  assert.equal(await slotStatus(availableId), "available");
});

// ---------------------------------------------------------------------------
// Double booking
// ---------------------------------------------------------------------------

test("double booking the same slot is prevented", async () => {
  const turf = await createTurf(ownerA.id);
  const slot = await createSlot(turf._id);
  const slotId = slot._id.toString();

  const first = await bookSlot(player1Agent, player1Csrf, slotId);
  assert.equal(first.status, 201);

  const second = await bookSlot(player2Agent, player2Csrf, slotId);
  assert.equal(second.status, 409);
  assert.equal(second.body.success, false);
  assert.match(second.body.message, /no longer available/i);

  assert.equal(await slotStatus(slotId), "booked");
  assert.equal(await Booking.countDocuments({ slot: slot._id }), 1);
});

// ---------------------------------------------------------------------------
// Player bookings list / details
// ---------------------------------------------------------------------------

test("players only see their own bookings, with filters, pagination and summary", async () => {
  // Earlier tests booked other slots with these two players; start clean so
  // totals and pagination assertions are deterministic.
  await Booking.deleteMany({ user: { $in: [player1.id, player2.id] } });

  const turf = await createTurf(ownerA.id);
  const slot1 = await createSlot(turf._id, { startTime: "07:00", endTime: "08:00" });
  const slot2 = await createSlot(turf._id, { startTime: "08:00", endTime: "09:00" });
  const slot3 = await createSlot(turf._id, { startTime: "09:00", endTime: "10:00" });

  const booking1 = await bookOrFail(player1Agent, player1Csrf, slot1._id.toString());
  await bookOrFail(player1Agent, player1Csrf, slot2._id.toString());
  await bookOrFail(player2Agent, player2Csrf, slot3._id.toString());

  const list = await player1Agent.get("/api/bookings").expect(200);
  assert.equal(list.body.success, true);
  const bookings = list.body.data.bookings as Array<Record<string, unknown>>;
  assert.equal(bookings.length, 2);
  assert.ok(bookings.every((booking) => (booking.user as { id: string }).id === player1.id));
  assert.ok(!bookings.some((booking) => booking.id === booking1.id && booking.user && (booking.user as { id: string }).id !== player1.id));

  assert.deepEqual(list.body.data.summary, {
    total: 2,
    pending: 2,
    approved: 0,
    rejected: 0,
    cancelled: 0,
    completed: 0,
  });
  assert.equal(list.body.data.pagination.page, 1);
  assert.equal(list.body.data.pagination.total, 2);
  assert.equal(list.body.data.pagination.totalPages, 1);

  // Pagination.
  const pageOne = await player1Agent.get("/api/bookings?limit=1&page=1").expect(200);
  assert.equal(pageOne.body.data.bookings.length, 1);
  assert.equal(pageOne.body.data.pagination.totalPages, 2);
  assert.equal(pageOne.body.data.pagination.hasNextPage, true);
  const pageTwo = await player1Agent.get("/api/bookings?limit=1&page=2").expect(200);
  assert.equal(pageTwo.body.data.bookings.length, 1);
  assert.equal(pageTwo.body.data.pagination.hasPrevPage, true);
  assert.notEqual(pageOne.body.data.bookings[0].id, pageTwo.body.data.bookings[0].id);

  // Status filter and strict query validation.
  const pending = await player1Agent.get("/api/bookings?status=pending").expect(200);
  assert.equal(pending.body.data.bookings.length, 2);
  const approved = await player1Agent.get("/api/bookings?status=approved").expect(200);
  assert.equal(approved.body.data.bookings.length, 0);
  assert.equal((await player1Agent.get("/api/bookings?status=confirmed")).status, 400);
  assert.equal((await player1Agent.get("/api/bookings?userId=abc")).status, 400);
  assert.equal((await player1Agent.get("/api/bookings?limit=0")).status, 400);

  // Player 2's list only contains their own booking.
  const player2List = await player2Agent.get("/api/bookings").expect(200);
  assert.equal(player2List.body.data.bookings.length, 1);
  assert.equal(player2List.body.data.bookings[0].user.id, player2.id);

  // Details: owner of the booking and admins only.
  const bookingId = booking1.id as string;
  const ownDetail = await player1Agent.get(`/api/bookings/${bookingId}`).expect(200);
  assert.equal(ownDetail.body.data.booking.id, bookingId);
  assert.equal(ownDetail.body.data.booking.status, "pending");
  assert.ok(!("__v" in ownDetail.body.data.booking));

  assert.equal((await player2Agent.get(`/api/bookings/${bookingId}`)).status, 403);
  assert.equal((await ownerAAgent.get(`/api/bookings/${bookingId}`)).status, 403);
  assert.equal((await request(app).get(`/api/bookings/${bookingId}`)).status, 401);
  assert.equal((await adminAgent.get(`/api/bookings/${bookingId}`)).status, 200);

  assert.equal((await player1Agent.get("/api/bookings/not-an-id")).status, 400);
  assert.equal(
    (await player1Agent.get("/api/bookings/64b7f1c2a1b2c3d4e5f60718")).status,
    404,
  );

  // Players cannot use owner/admin endpoints.
  assert.equal((await player1Agent.get("/api/bookings/manage")).status, 403);
  assert.equal(
    (await player1Agent.get(`/api/bookings/manage/${bookingId}`)).status,
    403,
  );
  assert.equal(
    (
      await patchWithCsrf(
        player1Agent,
        `/api/bookings/${bookingId}/approve`,
        {},
        player1Csrf,
      )
    ).status,
    403,
  );
});

// ---------------------------------------------------------------------------
// Cancellation
// ---------------------------------------------------------------------------

test("players can cancel eligible bookings and the slot is released", async () => {
  const turf = await createTurf(ownerA.id);

  // Pending booking -> cancelled.
  const slot1 = await createSlot(turf._id, { startTime: "07:00", endTime: "08:00" });
  const booking1 = await bookOrFail(player1Agent, player1Csrf, slot1._id.toString());
  const cancel1 = await patchWithCsrf(
    player1Agent,
    `/api/bookings/${booking1.id}/cancel`,
    {},
    player1Csrf,
  );
  assert.equal(cancel1.status, 200, JSON.stringify(cancel1.body));
  assert.equal(cancel1.body.data.booking.status, "cancelled");
  assert.ok(cancel1.body.data.booking.cancelledAt);
  assert.equal(await slotStatus(slot1._id.toString()), "available");

  // The released slot can be booked again and cancelled after approval.
  const booking2 = await bookOrFail(player2Agent, player2Csrf, slot1._id.toString());
  assert.equal(booking2.status, "pending");
  const approve = await patchWithCsrf(
    ownerAAgent,
    `/api/bookings/${booking2.id}/approve`,
    {},
    ownerACsrf,
  );
  assert.equal(approve.status, 200);
  assert.equal(approve.body.data.booking.status, "approved");
  assert.equal(await slotStatus(slot1._id.toString()), "booked");

  const cancelApproved = await patchWithCsrf(
    player2Agent,
    `/api/bookings/${booking2.id}/cancel`,
    {},
    player2Csrf,
  );
  assert.equal(cancelApproved.status, 200);
  assert.equal(cancelApproved.body.data.booking.status, "cancelled");
  assert.equal(await slotStatus(slot1._id.toString()), "available");

  // Cancelling twice is rejected.
  const cancelAgain = await patchWithCsrf(
    player2Agent,
    `/api/bookings/${booking2.id}/cancel`,
    {},
    player2Csrf,
  );
  assert.equal(cancelAgain.status, 409);

  // Another player (and the turf owner) cannot cancel someone else's booking.
  const slot2 = await createSlot(turf._id, { startTime: "08:00", endTime: "09:00" });
  const booking3 = await bookOrFail(player1Agent, player1Csrf, slot2._id.toString());
  const otherPlayer = await patchWithCsrf(
    player2Agent,
    `/api/bookings/${booking3.id}/cancel`,
    {},
    player2Csrf,
  );
  assert.equal(otherPlayer.status, 403);
  assert.match(otherPlayer.body.message, /only cancel your own/i);
  const turfOwner = await patchWithCsrf(
    ownerAAgent,
    `/api/bookings/${booking3.id}/cancel`,
    {},
    ownerACsrf,
  );
  assert.equal(turfOwner.status, 403);
  const guest = await patchWithCsrf(
    request.agent(app),
    `/api/bookings/${booking3.id}/cancel`,
    {},
    "no-token",
  );
  assert.equal(guest.status, 403); // blocked by CSRF before auth
  assert.equal(await slotStatus(slot2._id.toString()), "booked");

  // Rejected bookings cannot be cancelled.
  const slot3 = await createSlot(turf._id, { startTime: "09:00", endTime: "10:00" });
  const booking4 = await bookOrFail(player1Agent, player1Csrf, slot3._id.toString());
  const reject = await patchWithCsrf(
    ownerAAgent,
    `/api/bookings/${booking4.id}/reject`,
    {},
    ownerACsrf,
  );
  assert.equal(reject.status, 200);
  assert.equal(reject.body.data.booking.status, "rejected");
  assert.equal(await slotStatus(slot3._id.toString()), "available");
  const cancelRejected = await patchWithCsrf(
    player1Agent,
    `/api/bookings/${booking4.id}/cancel`,
    {},
    player1Csrf,
  );
  assert.equal(cancelRejected.status, 409);

  // Completed bookings cannot be cancelled.
  const slot4 = await createSlot(turf._id, { startTime: "10:00", endTime: "11:00" });
  const booking5 = await bookOrFail(player1Agent, player1Csrf, slot4._id.toString());
  await patchWithCsrf(ownerAAgent, `/api/bookings/${booking5.id}/approve`, {}, ownerACsrf).expect(200);
  await patchWithCsrf(ownerAAgent, `/api/bookings/${booking5.id}/complete`, {}, ownerACsrf).expect(200);
  const cancelCompleted = await patchWithCsrf(
    player1Agent,
    `/api/bookings/${booking5.id}/cancel`,
    {},
    player1Csrf,
  );
  assert.equal(cancelCompleted.status, 409);

  // Past pending bookings cannot be cancelled.
  const pastSlot = await Slot.create({
    turf: turf._id,
    date: new Date(`${dateKeyOffset(-2)}T00:00:00.000Z`),
    startTime: "18:00",
    endTime: "19:00",
    price: 900,
    status: "booked",
  });
  const pastBooking = await Booking.create({
    user: player1.id,
    turf: turf._id,
    slot: pastSlot._id,
    status: "pending",
    totalAmount: 900,
  });
  const cancelPast = await patchWithCsrf(
    player1Agent,
    `/api/bookings/${pastBooking._id}/cancel`,
    {},
    player1Csrf,
  );
  assert.equal(cancelPast.status, 409);
  assert.match(cancelPast.body.message, /past bookings/i);
  assert.equal(await slotStatus(pastSlot._id.toString()), "booked");

  // Invalid id is validated before any action.
  const invalidId = await patchWithCsrf(
    player1Agent,
    "/api/bookings/not-an-id/cancel",
    {},
    player1Csrf,
  );
  assert.equal(invalidId.status, 400);
});

// ---------------------------------------------------------------------------
// Owner management: view, approve, reject, complete
// ---------------------------------------------------------------------------

test("owners view and manage bookings only for their own turfs", async () => {
  const turfA = await createTurf(ownerA.id);
  const turfB = await createTurf(ownerB.id);

  const slotA1 = await createSlot(turfA._id, { startTime: "07:00", endTime: "08:00" });
  const slotA2 = await createSlot(turfA._id, { startTime: "08:00", endTime: "09:00" });
  const slotA3 = await createSlot(turfA._id, { startTime: "09:00", endTime: "10:00" });
  const slotB1 = await createSlot(turfB._id, { startTime: "07:00", endTime: "08:00" });

  const bookingA1 = await bookOrFail(player1Agent, player1Csrf, slotA1._id.toString());
  const bookingA2 = await bookOrFail(player2Agent, player2Csrf, slotA2._id.toString());
  const bookingA3 = await bookOrFail(player1Agent, player1Csrf, slotA3._id.toString());
  const bookingB1 = await bookOrFail(player1Agent, player1Csrf, slotB1._id.toString());

  // Owner A only sees bookings for turf A.
  const ownerAList = await ownerAAgent
    .get(`/api/bookings/manage?turfId=${turfA._id}`)
    .expect(200);
  const ownerABookings = ownerAList.body.data.bookings as Array<Record<string, unknown>>;
  assert.equal(ownerABookings.length, 3);
  assert.ok(
    ownerABookings.every(
      (booking) => (booking.turf as { id: string }).id === turfA._id.toString(),
    ),
  );
  assert.deepEqual(ownerAList.body.data.summary, {
    total: 3,
    pending: 3,
    approved: 0,
    rejected: 0,
    cancelled: 0,
    completed: 0,
  });

  // Without a turf filter, owner A still only gets own-turf bookings.
  const unfiltered = await ownerAAgent.get("/api/bookings/manage?limit=50").expect(200);
  const unfilteredTurfIds = (
    unfiltered.body.data.bookings as Array<{ turf: { id: string } }>
  ).map((booking) => booking.turf.id);
  assert.ok(unfilteredTurfIds.includes(turfA._id.toString()));
  assert.ok(!unfilteredTurfIds.includes(turfB._id.toString()));

  // Owner B only sees turf B's booking.
  const ownerBList = await ownerBAgent
    .get(`/api/bookings/manage?turfId=${turfB._id}`)
    .expect(200);
  assert.equal(ownerBList.body.data.bookings.length, 1);
  assert.equal(ownerBList.body.data.bookings[0].id, bookingB1.id);
  assert.equal(ownerBList.body.data.bookings[0].user.email, player1.email);

  // Filtering by another owner's turf is forbidden.
  assert.equal(
    (await ownerAAgent.get(`/api/bookings/manage?turfId=${turfB._id}`)).status,
    403,
  );
  assert.equal(
    (await ownerAAgent.get(`/api/bookings/manage?status=pending&turfId=${turfA._id}`)).status,
    200,
  );
  assert.equal(
    (await ownerAAgent.get("/api/bookings/manage?status=bogus")).status,
    400,
  );

  // Single booking access.
  assert.equal(
    (await ownerAAgent.get(`/api/bookings/manage/${bookingA1.id}`)).status,
    200,
  );
  assert.equal(
    (await ownerAAgent.get(`/api/bookings/manage/${bookingB1.id}`)).status,
    403,
  );
  assert.equal(
    (await ownerBAgent.patch(`/api/bookings/${bookingA1.id}/approve`).set("x-csrf-token", ownerBCsrf)).status,
    403,
  );
  assert.equal(
    (await ownerBAgent.patch(`/api/bookings/${bookingA1.id}/reject`).set("x-csrf-token", ownerBCsrf)).status,
    403,
  );
  assert.equal(
    (await ownerBAgent.patch(`/api/bookings/${bookingA1.id}/complete`).set("x-csrf-token", ownerBCsrf)).status,
    403,
  );

  // Approve A1: slot stays booked.
  const approve = await patchWithCsrf(
    ownerAAgent,
    `/api/bookings/${bookingA1.id}/approve`,
    {},
    ownerACsrf,
  );
  assert.equal(approve.status, 200, JSON.stringify(approve.body));
  assert.equal(approve.body.data.booking.status, "approved");
  assert.equal(approve.body.data.booking.slot.status, "booked");
  assert.equal(await slotStatus(slotA1._id.toString()), "booked");

  // Invalid transitions.
  assert.equal(
    (await patchWithCsrf(ownerAAgent, `/api/bookings/${bookingA1.id}/approve`, {}, ownerACsrf)).status,
    409,
  );
  assert.equal(
    (await patchWithCsrf(ownerAAgent, `/api/bookings/${bookingA1.id}/reject`, {}, ownerACsrf)).status,
    409,
  );
  assert.equal(
    (await patchWithCsrf(ownerAAgent, `/api/bookings/${bookingA3.id}/complete`, {}, ownerACsrf)).status,
    409,
  );

  // Complete A1 (approved -> completed); the slot remains booked.
  const complete = await patchWithCsrf(
    ownerAAgent,
    `/api/bookings/${bookingA1.id}/complete`,
    {},
    ownerACsrf,
  );
  assert.equal(complete.status, 200);
  assert.equal(complete.body.data.booking.status, "completed");
  assert.equal(await slotStatus(slotA1._id.toString()), "booked");
  assert.equal(
    (await patchWithCsrf(ownerAAgent, `/api/bookings/${bookingA1.id}/complete`, {}, ownerACsrf)).status,
    409,
  );

  // Reject A2 (pending -> rejected); the slot is released.
  const reject = await patchWithCsrf(
    ownerAAgent,
    `/api/bookings/${bookingA2.id}/reject`,
    {},
    ownerACsrf,
  );
  assert.equal(reject.status, 200);
  assert.equal(reject.body.data.booking.status, "rejected");
  assert.equal(await slotStatus(slotA2._id.toString()), "available");
  assert.equal(
    (await patchWithCsrf(ownerAAgent, `/api/bookings/${bookingA2.id}/reject`, {}, ownerACsrf)).status,
    409,
  );

  // Status filter and summary reflect the updates.
  const completedList = await ownerAAgent
    .get(`/api/bookings/manage?turfId=${turfA._id}&status=completed`)
    .expect(200);
  assert.equal(completedList.body.data.bookings.length, 1);
  assert.equal(completedList.body.data.bookings[0].id, bookingA1.id);
  assert.deepEqual(completedList.body.data.summary, {
    total: 3,
    pending: 1,
    approved: 0,
    rejected: 1,
    cancelled: 0,
    completed: 1,
  });

  // Invalid ids and missing bookings.
  assert.equal(
    (await ownerAAgent.patch("/api/bookings/not-an-id/approve").set("x-csrf-token", ownerACsrf)).status,
    400,
  );
  assert.equal(
    (
      await patchWithCsrf(
        ownerAAgent,
        "/api/bookings/64b7f1c2a1b2c3d4e5f60718/approve",
        {},
        ownerACsrf,
      )
    ).status,
    404,
  );
});

test("admins can view and manage every booking", async () => {
  const turfA = await createTurf(ownerA.id);
  const turfB = await createTurf(ownerB.id);

  const slotA = await createSlot(turfA._id, { startTime: "07:00", endTime: "08:00" });
  const slotB1 = await createSlot(turfB._id, { startTime: "07:00", endTime: "08:00" });
  const slotB2 = await createSlot(turfB._id, { startTime: "08:00", endTime: "09:00" });
  const slotB3 = await createSlot(turfB._id, { startTime: "09:00", endTime: "10:00" });

  const bookingA = await bookOrFail(player1Agent, player1Csrf, slotA._id.toString());
  const bookingB1 = await bookOrFail(player2Agent, player2Csrf, slotB1._id.toString());
  const bookingB2 = await bookOrFail(player1Agent, player1Csrf, slotB2._id.toString());
  const bookingB3 = await bookOrFail(player2Agent, player2Csrf, slotB3._id.toString());

  // Admin sees bookings across owners and can filter by turf.
  const all = await adminAgent.get("/api/bookings/manage?limit=50").expect(200);
  const allIds = (all.body.data.bookings as Array<{ id: string }>).map((b) => b.id);
  for (const booking of [bookingA, bookingB1, bookingB2, bookingB3]) {
    assert.ok(allIds.includes(booking.id as string));
  }
  assert.ok(all.body.data.summary.total >= 4);

  const turfBList = await adminAgent
    .get(`/api/bookings/manage?turfId=${turfB._id}`)
    .expect(200);
  assert.equal(turfBList.body.data.bookings.length, 3);

  // Admin can read any booking and run owner actions.
  assert.equal(
    (await adminAgent.get(`/api/bookings/manage/${bookingA.id}`)).status,
    200,
  );
  assert.equal(
    (await adminAgent.get(`/api/bookings/manage/${bookingB1.id}`)).status,
    200,
  );

  // Approve bookingB1 (owner B's turf) as admin, then complete it.
  const adminApprove = await patchWithCsrf(
    adminAgent,
    `/api/bookings/${bookingB1.id}/approve`,
    {},
    adminCsrf,
  );
  assert.equal(adminApprove.status, 200);
  assert.equal(adminApprove.body.data.booking.status, "approved");
  const adminComplete = await patchWithCsrf(
    adminAgent,
    `/api/bookings/${bookingB1.id}/complete`,
    {},
    adminCsrf,
  );
  assert.equal(adminComplete.status, 200);
  assert.equal(adminComplete.body.data.booking.status, "completed");

  // Reject bookingB2 as admin; the slot is released.
  const adminReject = await patchWithCsrf(
    adminAgent,
    `/api/bookings/${bookingB2.id}/reject`,
    {},
    adminCsrf,
  );
  assert.equal(adminReject.status, 200);
  assert.equal(adminReject.body.data.booking.status, "rejected");
  assert.equal(await slotStatus(slotB2._id.toString()), "available");

  // Admin can cancel any active booking; the slot is released.
  const adminCancel = await patchWithCsrf(
    adminAgent,
    `/api/bookings/${bookingB3.id}/cancel`,
    {},
    adminCsrf,
  );
  assert.equal(adminCancel.status, 200);
  assert.equal(adminCancel.body.data.booking.status, "cancelled");
  assert.ok(adminCancel.body.data.booking.cancelledAt);
  assert.equal(await slotStatus(slotB3._id.toString()), "available");

  // Terminal bookings can't be cancelled or approved.
  assert.equal(
    (await patchWithCsrf(adminAgent, `/api/bookings/${bookingB3.id}/cancel`, {}, adminCsrf)).status,
    409,
  );
  assert.equal(
    (await patchWithCsrf(adminAgent, `/api/bookings/${bookingB1.id}/approve`, {}, adminCsrf)).status,
    409,
  );

  // Owner A can now view bookingA and approve it.
  const ownerAApprove = await patchWithCsrf(
    ownerAAgent,
    `/api/bookings/${bookingA.id}/approve`,
    {},
    ownerACsrf,
  );
  assert.equal(ownerAApprove.status, 200);
  assert.equal(ownerAApprove.body.data.booking.status, "approved");

  // Management list pagination.
  const pageOne = await adminAgent
    .get(`/api/bookings/manage?turfId=${turfB._id}&limit=2&page=1`)
    .expect(200);
  assert.equal(pageOne.body.data.bookings.length, 2);
  assert.equal(pageOne.body.data.pagination.total, 3);
  assert.equal(pageOne.body.data.pagination.totalPages, 2);
  assert.equal(pageOne.body.data.pagination.hasNextPage, true);

  // Unknown turf filter is a 404 for admins too.
  assert.equal(
    (
      await adminAgent.get(
        "/api/bookings/manage?turfId=64b7f1c2a1b2c3d4e5f60718",
      )
    ).status,
    404,
  );
  assert.equal(
    (await adminAgent.get("/api/bookings/manage?turfId=not-an-id")).status,
    400,
  );
});
