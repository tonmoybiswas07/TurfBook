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
  deleteWithCsrf,
  patchWithCsrf,
  validSlotBody,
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
const { Slot, Booking, Turf } = models;

let ownerA: TestUser;
let ownerB: TestUser;
let admin: TestUser;
let player: TestUser;
let ownerAAgent: TestAgent;
let ownerBAgent: TestAgent;
let adminAgent: TestAgent;
let playerAgent: TestAgent;
let ownerACsrf: string;
let ownerBCsrf: string;
let adminCsrf: string;
let playerCsrf: string;

let turfAId: string;
let turfBId: string;

before(async () => {
  ownerA = await createTestUser(ctx, {
    email: "owner-a@slots.test",
    role: "owner",
    name: "Slot Owner A",
  });
  ownerB = await createTestUser(ctx, {
    email: "owner-b@slots.test",
    role: "owner",
    name: "Slot Owner B",
  });
  admin = await createTestUser(ctx, {
    email: "admin@slots.test",
    role: "admin",
    name: "Slot Admin",
  });
  player = await createTestUser(ctx, {
    email: "player@slots.test",
    role: "player",
    name: "Slot Player",
  });

  ({ agent: ownerAAgent, csrfToken: ownerACsrf } = await loginAs(app, ownerA.email));
  ({ agent: ownerBAgent, csrfToken: ownerBCsrf } = await loginAs(app, ownerB.email));
  ({ agent: adminAgent, csrfToken: adminCsrf } = await loginAs(app, admin.email));
  ({ agent: playerAgent, csrfToken: playerCsrf } = await loginAs(app, player.email));

  const turfA = await insertTurf(ctx, ownerA.id, {
    name: "Slot Test Arena A",
    pricePerHour: 1200,
    openTime: "06:00",
    closeTime: "23:00",
  });
  const turfB = await insertTurf(ctx, ownerB.id, {
    name: "Slot Test Arena B",
    pricePerHour: 900,
    openTime: "06:00",
    closeTime: "22:00",
  });
  turfAId = turfA._id.toString();
  turfBId = turfB._id.toString();
});

let uniqueTimeCounter = 0;

/** A unique minute within opening hours, so tests never collide by accident. */
function nextTimeRange(): { startTime: string; endTime: string } {
  const baseMinutes = 6 * 60 + uniqueTimeCounter * 60;
  uniqueTimeCounter += 1;
  const format = (minutes: number) =>
    `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
  return { startTime: format(baseMinutes), endTime: format(baseMinutes + 60) };
}

async function createSlotViaApi(
  turfId: string,
  overrides: Record<string, unknown> = {},
  actor: "ownerA" | "ownerB" | "admin" = "ownerA",
): Promise<Record<string, unknown> & { id: string }> {
  const agent = actor === "ownerA" ? ownerAAgent : actor === "ownerB" ? ownerBAgent : adminAgent;
  const csrf = actor === "ownerA" ? ownerACsrf : actor === "ownerB" ? ownerBCsrf : adminCsrf;
  const res = await postWithCsrf(
    agent,
    "/api/slots",
    validSlotBody(turfId, { ...nextTimeRange(), ...overrides }),
    csrf,
  );
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.data.slot as Record<string, unknown> & { id: string };
}

// ---------------------------------------------------------------------------
// CRUD and defaults
// ---------------------------------------------------------------------------

test("owner creates, lists, updates and deletes a slot for an own turf", async () => {
  const date = dateKeyOffset(4);
  const created = await postWithCsrf(
    ownerAAgent,
    "/api/slots",
    { turfId: turfAId, date, startTime: "10:00", endTime: "11:00" },
    ownerACsrf,
  );
  assert.equal(created.status, 201, JSON.stringify(created.body));
  assert.equal(created.body.success, true);

  const slot = created.body.data.slot as Record<string, unknown>;
  assert.match(slot.id as string, /^[0-9a-f]{24}$/);
  assert.deepEqual(slot.turf, { id: turfAId, name: "Slot Test Arena A" });
  assert.equal(slot.date, date);
  assert.equal(slot.startTime, "10:00");
  assert.equal(slot.endTime, "11:00");
  // Price defaults to the turf's hourly price when omitted.
  assert.equal(slot.price, 1200);
  assert.equal(slot.status, "available");
  assert.ok(!("__v" in slot));

  // Duplicate start time is rejected.
  const duplicate = await postWithCsrf(
    ownerAAgent,
    "/api/slots",
    { turfId: turfAId, date, startTime: "10:00", endTime: "11:00" },
    ownerACsrf,
  );
  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.body.success, false);

  // Management list can be filtered by turf and date.
  const list = await ownerAAgent
    .get(`/api/slots/manage?turfId=${turfAId}&date=${date}`)
    .expect(200);
  assert.equal(list.body.data.slots.length, 1);
  assert.equal(list.body.data.slots[0].id, slot.id);
  assert.equal(list.body.data.pagination.total, 1);

  // Single slot for editing.
  const detail = await ownerAAgent.get(`/api/slots/manage/${slot.id}`).expect(200);
  assert.equal(detail.body.data.slot.id, slot.id);

  // Update time, price and status (blocked is allowed manually).
  const updated = await patchWithCsrf(
    ownerAAgent,
    `/api/slots/${slot.id}`,
    { startTime: "18:00", endTime: "19:30", price: 1500, status: "blocked" },
    ownerACsrf,
  );
  assert.equal(updated.status, 200, JSON.stringify(updated.body));
  assert.equal(updated.body.data.slot.startTime, "18:00");
  assert.equal(updated.body.data.slot.endTime, "19:30");
  assert.equal(updated.body.data.slot.price, 1500);
  assert.equal(updated.body.data.slot.status, "blocked");

  // Status can be set back to available.
  const reopened = await patchWithCsrf(
    ownerAAgent,
    `/api/slots/${slot.id}`,
    { status: "available" },
    ownerACsrf,
  );
  assert.equal(reopened.status, 200);
  assert.equal(reopened.body.data.slot.status, "available");

  // Delete returns data: null and the slot is gone.
  const removed = await deleteWithCsrf(ownerAAgent, `/api/slots/${slot.id}`, ownerACsrf);
  assert.equal(removed.status, 200);
  assert.equal(removed.body.success, true);
  assert.equal(removed.body.data, null);

  const missing = await ownerAAgent.get(`/api/slots/manage/${slot.id}`);
  assert.equal(missing.status, 404);
  assert.equal(missing.body.success, false);
});

test("slot management list supports status filters and pagination", async () => {
  const date = dateKeyOffset(5);
  const rangeA = nextTimeRange();
  const rangeB = nextTimeRange();
  const rangeC = nextTimeRange();

  const slotA = await createSlotViaApi(turfAId, { date, ...rangeA, status: "available" });
  const slotB = await createSlotViaApi(turfAId, { date, ...rangeB, status: "blocked" });
  await createSlotViaApi(turfAId, { date, ...rangeC, status: "available" });

  const blocked = await ownerAAgent
    .get(`/api/slots/manage?turfId=${turfAId}&date=${date}&status=blocked`)
    .expect(200);
  assert.equal(blocked.body.data.slots.length, 1);
  assert.equal(blocked.body.data.slots[0].id, slotB.id);

  const pageOne = await ownerAAgent
    .get(`/api/slots/manage?turfId=${turfAId}&date=${date}&limit=2&page=1`)
    .expect(200);
  assert.equal(pageOne.body.data.slots.length, 2);
  assert.equal(pageOne.body.data.pagination.total, 3);
  assert.equal(pageOne.body.data.pagination.totalPages, 2);
  assert.equal(pageOne.body.data.pagination.hasNextPage, true);
  assert.equal(pageOne.body.data.pagination.hasPrevPage, false);

  const pageTwo = await ownerAAgent
    .get(`/api/slots/manage?turfId=${turfAId}&date=${date}&limit=2&page=2`)
    .expect(200);
  assert.equal(pageTwo.body.data.slots.length, 1);
  assert.notEqual(pageTwo.body.data.slots[0].id, slotA.id);
  assert.notEqual(pageTwo.body.data.slots[0].id, slotB.id);
});

// ---------------------------------------------------------------------------
// Overlap prevention and validation
// ---------------------------------------------------------------------------

test("overlapping slots are rejected, adjacent slots and other turfs are allowed", async () => {
  const date = dateKeyOffset(6);
  const base = await createSlotViaApi(turfAId, {
    date,
    startTime: "09:00",
    endTime: "10:30",
  });
  assert.equal(base.startTime, "09:00");

  const overlapCases = [
    { startTime: "09:00", endTime: "10:30" }, // exact duplicate
    { startTime: "09:30", endTime: "10:00" }, // contained inside
    { startTime: "08:00", endTime: "09:30" }, // starts before, overlaps start
    { startTime: "10:00", endTime: "11:00" }, // overlaps end
    { startTime: "08:00", endTime: "12:00" }, // fully contains the slot
  ];

  for (const range of overlapCases) {
    const res = await postWithCsrf(
      ownerAAgent,
      "/api/slots",
      { turfId: turfAId, date, ...range },
      ownerACsrf,
    );
    assert.equal(res.status, 409, `${range.startTime}-${range.endTime}: ${JSON.stringify(res.body)}`);
    assert.equal(res.body.success, false);
    assert.ok(res.body.errors.some((issue: { field: string }) => issue.field === "startTime"));
  }

  // Back-to-back slots are not overlapping.
  const adjacent = await createSlotViaApi(turfAId, {
    date,
    startTime: "10:30",
    endTime: "11:30",
  });
  assert.equal(adjacent.status, "available");

  const adjacentBefore = await createSlotViaApi(turfAId, {
    date,
    startTime: "08:00",
    endTime: "09:00",
  });
  assert.equal(adjacentBefore.startTime, "08:00");

  // Another day and another turf may reuse the same time.
  const otherDay = await createSlotViaApi(turfAId, {
    date: dateKeyOffset(7),
    startTime: "09:00",
    endTime: "10:30",
  });
  assert.equal(otherDay.date, dateKeyOffset(7));

  const otherTurf = await createSlotViaApi(
    turfBId,
    { date, startTime: "09:00", endTime: "10:30" },
    "ownerB",
  );
  assert.equal((otherTurf.turf as { id: string }).id, turfBId);

  // Updating a slot so it overlaps another slot is rejected too.
  const conflictingUpdate = await patchWithCsrf(
    ownerAAgent,
    `/api/slots/${adjacentBefore.id}`,
    { startTime: "09:30", endTime: "10:00" },
    ownerACsrf,
  );
  assert.equal(conflictingUpdate.status, 409);

  // Updating just the price does not trigger a false overlap with itself.
  const priceUpdate = await patchWithCsrf(
    ownerAAgent,
    `/api/slots/${base.id}`,
    { price: 1400 },
    ownerACsrf,
  );
  assert.equal(priceUpdate.status, 200, JSON.stringify(priceUpdate.body));
  assert.equal(priceUpdate.body.data.slot.price, 1400);
  assert.equal(priceUpdate.body.data.slot.endTime, "10:30");
});

test("slot validation rejects bad dates, times, opening hours and unknown fields", async () => {
  const validDate = dateKeyOffset(8);

  const invalidBodies: Array<{ name: string; body: Record<string, unknown>; field: string }> = [
    {
      name: "impossible calendar date",
      body: { ...validSlotBody(turfAId), date: "2026-02-30" },
      field: "date",
    },
    {
      name: "malformed date",
      body: { ...validSlotBody(turfAId), date: "24-12-2026" },
      field: "date",
    },
    {
      name: "past date",
      body: { ...validSlotBody(turfAId), date: dateKeyOffset(-1) },
      field: "date",
    },
    {
      name: "end before start",
      body: { ...validSlotBody(turfAId), startTime: "10:00", endTime: "09:00" },
      field: "endTime",
    },
    {
      name: "end equals start",
      body: { ...validSlotBody(turfAId), startTime: "10:00", endTime: "10:00" },
      field: "endTime",
    },
    {
      name: "bad start time format",
      body: { ...validSlotBody(turfAId), startTime: "7:00" },
      field: "startTime",
    },
    {
      name: "impossible time",
      body: { ...validSlotBody(turfAId), endTime: "24:00" },
      field: "endTime",
    },
    {
      name: "negative price",
      body: { ...validSlotBody(turfAId), price: -5 },
      field: "price",
    },
    {
      name: "price is not a number",
      body: { ...validSlotBody(turfAId), price: "1000" },
      field: "price",
    },
    {
      name: "client supplied ownerId",
      body: { ...validSlotBody(turfAId), ownerId: ownerB.id },
      field: "body",
    },
    {
      name: "status booked is server-managed",
      body: { ...validSlotBody(turfAId), status: "booked" },
      field: "status",
    },
    {
      name: "invalid turf id",
      body: { ...validSlotBody(turfAId), turfId: "not-an-id" },
      field: "turfId",
    },
  ];

  for (const item of invalidBodies) {
    const res = await postWithCsrf(ownerAAgent, "/api/slots", item.body, ownerACsrf);
    assert.equal(res.status, 400, `${item.name}: ${JSON.stringify(res.body)}`);
    assert.equal(res.body.success, false);
    assert.ok(
      res.body.errors.some((issue: { field: string }) => issue.field === item.field),
      `${item.name}: expected error on "${item.field}", got ${JSON.stringify(res.body.errors)}`,
    );
  }

  // Times outside the turf's opening hours (06:00–23:00) are rejected.
  const beforeOpen = await postWithCsrf(
    ownerAAgent,
    "/api/slots",
    { ...validSlotBody(turfAId), startTime: "05:00", endTime: "06:00" },
    ownerACsrf,
  );
  assert.equal(beforeOpen.status, 400);
  assert.match(beforeOpen.body.message, /opening hours/i);

  const afterClose = await postWithCsrf(
    ownerAAgent,
    "/api/slots",
    { ...validSlotBody(turfAId), startTime: "22:30", endTime: "23:30" },
    ownerACsrf,
  );
  assert.equal(afterClose.status, 400);
  assert.match(afterClose.body.message, /opening hours/i);

  // Empty PATCH body and invalid ids.
  const slot = await createSlotViaApi(turfAId, { date: validDate });
  const emptyPatch = await patchWithCsrf(
    ownerAAgent,
    `/api/slots/${slot.id}`,
    {},
    ownerACsrf,
  );
  assert.equal(emptyPatch.status, 400);

  const pastPatch = await patchWithCsrf(
    ownerAAgent,
    `/api/slots/${slot.id}`,
    { date: dateKeyOffset(-2) },
    ownerACsrf,
  );
  assert.equal(pastPatch.status, 400);

  const unknownPatch = await patchWithCsrf(
    ownerAAgent,
    `/api/slots/${slot.id}`,
    { turfId: turfBId },
    ownerACsrf,
  );
  assert.equal(unknownPatch.status, 400);

  const badIdCases = [
    ownerAAgent.get("/api/slots/not-an-id"),
    ownerAAgent.get("/api/slots/manage/not-an-id"),
    patchWithCsrf(ownerAAgent, "/api/slots/not-an-id", { price: 100 }, ownerACsrf),
    deleteWithCsrf(ownerAAgent, "/api/slots/not-an-id", ownerACsrf),
  ];
  for (const res of await Promise.all(badIdCases)) {
    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
  }

  // A missing turf id is a 404.
  const missingTurf = await postWithCsrf(
    ownerAAgent,
    "/api/slots",
    validSlotBody("64b7f1c2a1b2c3d4e5f60718"),
    ownerACsrf,
  );
  assert.equal(missingTurf.status, 404);
});

// ---------------------------------------------------------------------------
// Access control
// ---------------------------------------------------------------------------

test("slot permissions: guests, players, other owners and admins", async () => {
  const slotA = await createSlotViaApi(turfAId, { date: dateKeyOffset(9) });
  const slotB = await createSlotViaApi(turfBId, { date: dateKeyOffset(9) }, "ownerB");

  const guest = request.agent(app);
  const guestCsrf = await fetchCsrf(guest);

  // Guests are rejected everywhere on private slot routes.
  assert.equal((await guest.get("/api/slots/manage")).status, 401);
  assert.equal((await guest.get(`/api/slots/manage/${slotA.id}`)).status, 401);
  assert.equal(
    (await postWithCsrf(guest, "/api/slots", validSlotBody(turfAId), guestCsrf)).status,
    401,
  );
  assert.equal(
    (await patchWithCsrf(guest, `/api/slots/${slotA.id}`, { price: 1 }, guestCsrf)).status,
    401,
  );
  assert.equal(
    (await deleteWithCsrf(guest, `/api/slots/${slotA.id}`, guestCsrf)).status,
    401,
  );

  // Players cannot manage slots.
  assert.equal((await playerAgent.get("/api/slots/manage")).status, 403);
  assert.equal(
    (await postWithCsrf(playerAgent, "/api/slots", validSlotBody(turfAId), playerCsrf)).status,
    403,
  );
  assert.equal(
    (await patchWithCsrf(playerAgent, `/api/slots/${slotA.id}`, { price: 1 }, playerCsrf)).status,
    403,
  );
  assert.equal(
    (await deleteWithCsrf(playerAgent, `/api/slots/${slotA.id}`, playerCsrf)).status,
    403,
  );

  // Owner B cannot touch owner A's turf or slot.
  assert.equal(
    (await ownerBAgent.get(`/api/slots/manage?turfId=${turfAId}`)).status,
    403,
  );
  assert.equal(
    (await ownerBAgent.get(`/api/slots/manage/${slotA.id}`)).status,
    403,
  );
  assert.equal(
    (await postWithCsrf(ownerBAgent, "/api/slots", validSlotBody(turfAId), ownerBCsrf)).status,
    403,
  );
  assert.equal(
    (await patchWithCsrf(ownerBAgent, `/api/slots/${slotA.id}`, { price: 1 }, ownerBCsrf)).status,
    403,
  );
  assert.equal(
    (await deleteWithCsrf(ownerBAgent, `/api/slots/${slotA.id}`, ownerBCsrf)).status,
    403,
  );

  // Owner B's unfiltered management list only contains own slots.
  const ownerBList = await ownerBAgent.get("/api/slots/manage?limit=100").expect(200);
  const ownerBSlotIds = ownerBList.body.data.slots.map((slot: { id: string }) => slot.id);
  assert.ok(ownerBSlotIds.includes(slotB.id as string));
  assert.ok(!ownerBSlotIds.includes(slotA.id as string));

  // Admin can view and manage every slot.
  const adminList = await adminAgent.get(`/api/slots/manage?turfId=${turfAId}&limit=100`).expect(200);
  const adminSlotIds = adminList.body.data.slots.map((slot: { id: string }) => slot.id);
  assert.ok(adminSlotIds.includes(slotA.id as string));

  const adminDetail = await adminAgent.get(`/api/slots/manage/${slotA.id}`).expect(200);
  assert.equal(adminDetail.body.data.slot.id, slotA.id);

  const adminCreated = await postWithCsrf(
    adminAgent,
    "/api/slots",
    validSlotBody(turfAId, { date: dateKeyOffset(10) }),
    adminCsrf,
  );
  assert.equal(adminCreated.status, 201);

  const adminUpdated = await patchWithCsrf(
    adminAgent,
    `/api/slots/${slotA.id}`,
    { price: 1111 },
    adminCsrf,
  );
  assert.equal(adminUpdated.status, 200);
  assert.equal(adminUpdated.body.data.slot.price, 1111);

  const adminDeleted = await deleteWithCsrf(
    adminAgent,
    `/api/slots/${adminCreated.body.data.slot.id}`,
    adminCsrf,
  );
  assert.equal(adminDeleted.status, 200);
});

// ---------------------------------------------------------------------------
// Public availability
// ---------------------------------------------------------------------------

test("public slot listing only exposes available slots of active turfs for a date", async () => {
  const date = dateKeyOffset(11);
  const availableSlot = await createSlotViaApi(turfAId, {
    date,
    startTime: "07:00",
    endTime: "08:00",
  });

  const blocked = await createSlotViaApi(turfAId, {
    date,
    startTime: "08:00",
    endTime: "09:00",
    status: "blocked",
  });

  const booked = await createSlotViaApi(turfAId, {
    date,
    startTime: "09:00",
    endTime: "10:00",
  });
  await Slot.updateOne({ _id: booked.id }, { $set: { status: "booked" } });

  // Another day's slot must not leak into this date.
  await createSlotViaApi(turfAId, {
    date: dateKeyOffset(12),
    startTime: "07:00",
    endTime: "08:00",
  });

  const publicList = await request(app)
    .get(`/api/turfs/${turfAId}/slots?date=${date}`)
    .expect(200);
  assert.equal(publicList.body.success, true);
  const slots = publicList.body.data.slots as Array<Record<string, unknown>>;
  assert.equal(slots.length, 1);
  assert.equal(slots[0].id, availableSlot.id);
  assert.equal(slots[0].status, "available");
  assert.deepEqual(slots[0].turf, { id: turfAId, name: "Slot Test Arena A" });

  // Date is required and strictly validated.
  assert.equal((await request(app).get(`/api/turfs/${turfAId}/slots`)).status, 400);
  assert.equal(
    (await request(app).get(`/api/turfs/${turfAId}/slots?date=2026-02-30`)).status,
    400,
  );
  assert.equal(
    (await request(app).get(`/api/turfs/${turfAId}/slots?date=${date}&status=booked`)).status,
    400,
  );

  // Past dates simply have no bookable slots.
  const past = await request(app)
    .get(`/api/turfs/${turfAId}/slots?date=${dateKeyOffset(-3)}`)
    .expect(200);
  assert.deepEqual(past.body.data.slots, []);

  // Unknown and invalid turf ids.
  assert.equal(
    (await request(app).get(`/api/turfs/not-an-id/slots?date=${date}`)).status,
    400,
  );
  assert.equal(
    (await request(app).get(`/api/turfs/64b7f1c2a1b2c3d4e5f60718/slots?date=${date}`)).status,
    404,
  );

  // Hidden turfs are invisible to the public, including their slots.
  const hiddenTurf = await insertTurf(ctx, ownerA.id, {
    name: "Hidden Slot Turf",
    isActive: false,
  });
  const hiddenSlot = await Slot.create({
    turf: hiddenTurf._id,
    date: new Date(`${date}T00:00:00.000Z`),
    startTime: "18:00",
    endTime: "19:00",
    price: 500,
  });
  const hiddenList = await request(app).get(`/api/turfs/${hiddenTurf._id}/slots?date=${date}`);
  assert.equal(hiddenList.status, 404);
  assert.equal(hiddenList.body.message, "Turf not found.");
  assert.equal((await request(app).get(`/api/slots/${hiddenSlot._id}`)).status, 404);

  // Public slot details work for active turfs, whatever the slot status.
  const publicAvailable = await request(app).get(`/api/slots/${availableSlot.id}`).expect(200);
  assert.equal(publicAvailable.body.data.slot.id, availableSlot.id);
  const publicBooked = await request(app).get(`/api/slots/${booked.id}`).expect(200);
  assert.equal(publicBooked.body.data.slot.status, "booked");
  const publicBlocked = await request(app).get(`/api/slots/${blocked.id}`).expect(200);
  assert.equal(publicBlocked.body.data.slot.status, "blocked");
  assert.equal((await request(app).get("/api/slots/not-an-id")).status, 400);
  assert.equal(
    (await request(app).get("/api/slots/64b7f1c2a1b2c3d4e5f60718")).status,
    404,
  );
});

// ---------------------------------------------------------------------------
// Booked / blocked slot protection
// ---------------------------------------------------------------------------

test("booked slots are locked and slots with booking history cannot be deleted", async () => {
  const date = dateKeyOffset(13);
  const slot = await createSlotViaApi(turfAId, {
    date,
    startTime: "17:00",
    endTime: "18:00",
  });

  // Simulate a pending booking holding this slot.
  const booking = await Booking.create({
    user: player.id,
    turf: turfAId,
    slot: slot.id,
    status: "pending",
    totalAmount: 1000,
  });
  await Slot.updateOne({ _id: slot.id }, { $set: { status: "booked" } });

  const editBooked = await patchWithCsrf(
    ownerAAgent,
    `/api/slots/${slot.id}`,
    { price: 2000 },
    ownerACsrf,
  );
  assert.equal(editBooked.status, 409);
  assert.match(editBooked.body.message, /booked/i);

  const deleteActive = await deleteWithCsrf(ownerAAgent, `/api/slots/${slot.id}`, ownerACsrf);
  assert.equal(deleteActive.status, 409);
  assert.match(deleteActive.body.message, /active booking/i);

  // A cancelled booking frees the slot for editing, but its history stays.
  await Booking.updateOne({ _id: booking._id }, { $set: { status: "cancelled" } });
  await Slot.updateOne({ _id: slot.id }, { $set: { status: "available" } });

  const blockAfterCancel = await patchWithCsrf(
    ownerAAgent,
    `/api/slots/${slot.id}`,
    { status: "blocked" },
    ownerACsrf,
  );
  assert.equal(blockAfterCancel.status, 200);
  assert.equal(blockAfterCancel.body.data.slot.status, "blocked");

  const deleteWithHistory = await deleteWithCsrf(
    ownerAAgent,
    `/api/slots/${slot.id}`,
    ownerACsrf,
  );
  assert.equal(deleteWithHistory.status, 409);
  assert.match(deleteWithHistory.body.message, /booking history/i);

  // A slot marked booked without a booking record is still protected.
  const orphanBooked = await createSlotViaApi(turfAId, {
    date,
    startTime: "19:00",
    endTime: "20:00",
  });
  await Slot.updateOne({ _id: orphanBooked.id }, { $set: { status: "booked" } });
  const orphanEdit = await patchWithCsrf(
    ownerAAgent,
    `/api/slots/${orphanBooked.id}`,
    { status: "available" },
    ownerACsrf,
  );
  assert.equal(orphanEdit.status, 409);
  const orphanDelete = await deleteWithCsrf(
    ownerAAgent,
    `/api/slots/${orphanBooked.id}`,
    ownerACsrf,
  );
  assert.equal(orphanDelete.status, 409);

  // Sanity check the fixture's turf is still active.
  const turf = await Turf.findById(turfAId);
  assert.equal(turf?.isActive, true);
});
