import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { startTestApp } from "./helpers.js";
import {
  dateKeyOffset,
  signedRequest,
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

let owner: TestUser;
const players: TestUser[] = [];

before(async () => {
  owner = await createTestUser(ctx, {
    email: "owner@concurrency.test",
    role: "owner",
    name: "Race Owner",
  });

  for (let index = 0; index < 8; index += 1) {
    players.push(
      await createTestUser(ctx, {
        email: `player-${index}@concurrency.test`,
        role: "player",
        name: `Race Player ${index + 1}`,
      }),
    );
  }
});

let turfCounter = 0;

async function createTurfWithSlot(price = 1100, dateOffset = 3) {
  turfCounter += 1;
  const turf = await insertTurf(ctx, owner.id, {
    name: `Race Turf ${turfCounter}`,
    pricePerHour: 1000,
  });
  const slot = await Slot.create({
    turf: turf._id,
    date: new Date(`${dateKeyOffset(dateOffset)}T00:00:00.000Z`),
    startTime: "18:00",
    endTime: "19:00",
    price,
  });
  return { turf, slot };
}

test("concurrent booking requests for one slot: exactly one succeeds", async () => {
  const { turf, slot } = await createTurfWithSlot(1375);
  const slotId = slot._id.toString();

  const responses = await Promise.all(
    players.map((player) =>
      signedRequest(app, {
        userId: player.id,
        method: "post",
        path: "/api/bookings",
        body: { slotId },
      }),
    ),
  );

  const succeeded = responses.filter((res) => res.status === 201);
  const conflicts = responses.filter((res) => res.status === 409);
  assert.equal(succeeded.length, 1, `statuses: ${responses.map((r) => r.status).join(", ")}`);
  assert.equal(conflicts.length, players.length - 1);
  for (const conflict of conflicts) {
    assert.equal(conflict.body.success, false);
    assert.match(conflict.body.message, /no longer available/i);
  }

  const winner = succeeded[0].body.data.booking as {
    id: string;
    status: string;
    totalAmount: number;
    user: { id: string };
    slot: { id: string };
  };
  assert.equal(winner.status, "pending");
  assert.equal(winner.totalAmount, 1375);
  assert.equal(winner.slot.id, slotId);
  assert.ok(players.some((player) => player.id === winner.user.id));

  // Database state: one booking, slot booked, correct owner of the booking.
  const bookings = await Booking.find({ slot: slot._id });
  assert.equal(bookings.length, 1);
  assert.equal(bookings[0]._id.toString(), winner.id);
  assert.equal(bookings[0].user.toString(), winner.user.id);
  assert.equal(bookings[0].turf.toString(), turf._id.toString());
  assert.equal(bookings[0].totalAmount, 1375);

  const storedSlot = await Slot.findById(slot._id);
  assert.equal(storedSlot?.status, "booked");

  // Only the winner sees a booking in "my bookings".
  for (const player of players) {
    const mine = await signedRequest(app, {
      userId: player.id,
      method: "get",
      path: "/api/bookings",
    }).expect(200);
    const expected = player.id === winner.user.id ? 1 : 0;
    assert.equal(mine.body.data.bookings.length, expected);
  }
});

test("concurrent requests from the same player cannot double book", async () => {
  const { slot } = await createTurfWithSlot(900, 4);
  const slotId = slot._id.toString();
  const player = players[0];

  const responses = await Promise.all(
    Array.from({ length: 6 }, () =>
      signedRequest(app, {
        userId: player.id,
        method: "post",
        path: "/api/bookings",
        body: { slotId },
      }),
    ),
  );

  const statuses = responses.map((res) => res.status);
  assert.equal(statuses.filter((status) => status === 201).length, 1);
  assert.equal(statuses.filter((status) => status === 409).length, 5);
  assert.equal(await Booking.countDocuments({ slot: slot._id }), 1);
});

test("concurrent approve and reject: one wins and the slot stays consistent", async () => {
  const { slot } = await createTurfWithSlot(1200, 5);
  const player = players[1];

  const created = await signedRequest(app, {
    userId: player.id,
    method: "post",
    path: "/api/bookings",
    body: { slotId: slot._id.toString() },
  }).expect(201);
  const bookingId = created.body.data.booking.id as string;

  const [approveRes, rejectRes] = await Promise.all([
    signedRequest(app, {
      userId: owner.id,
      method: "patch",
      path: `/api/bookings/${bookingId}/approve`,
    }),
    signedRequest(app, {
      userId: owner.id,
      method: "patch",
      path: `/api/bookings/${bookingId}/reject`,
    }),
  ]);

  const statuses = [approveRes.status, rejectRes.status].sort();
  assert.deepEqual(statuses, [200, 409]);

  const storedBooking = await Booking.findById(bookingId);
  const storedSlot = await Slot.findById(slot._id);

  if (storedBooking?.status === "approved") {
    assert.equal(approveRes.status, 200);
    assert.equal(rejectRes.status, 409);
    assert.equal(storedSlot?.status, "booked");
  } else {
    assert.equal(storedBooking?.status, "rejected");
    assert.equal(rejectRes.status, 200);
    assert.equal(approveRes.status, 409);
    assert.equal(storedSlot?.status, "available");
  }
});
