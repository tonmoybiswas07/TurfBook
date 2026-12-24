/**
 * Stage 6 — role dashboard tests.
 *
 * Every number these endpoints return is counted from MongoDB at request
 * time, so the fixtures below build a small known world and the assertions
 * check the exact totals (including what must NOT be counted: pending and
 * failed payments, other owners' turfs, other players' bookings).
 */
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import {
  assertNoSecrets,
  loginAs,
  postWithCsrf,
  startTestApp,
  type TestAgent,
} from "./helpers.js";
import { dateKeyOffset } from "./bookingTestUtils.js";
import { createTestUser, insertTurf, type TestUser } from "./turfTestUtils.js";
import type { Types } from "mongoose";
import type { BookingStatus, PaymentStatus } from "../constants/booking.js";

const ctx = await startTestApp();
after(async () => {
  await ctx.close();
});

const { app, models } = ctx;
const { Slot, Booking, Payment } = models;

// ---------------------------------------------------------------------------
// Fixtures: 6 users, 3 turfs, 10 bookings, 6 payments
// ---------------------------------------------------------------------------

let ownerA: TestUser;
let ownerB: TestUser;
let admin: TestUser;
let playerA: TestUser;
let playerB: TestUser;
let emptyPlayer: TestUser;

let playerAAgent: TestAgent;
let playerBAgent: TestAgent;
let ownerAAgent: TestAgent;
let ownerBAgent: TestAgent;
let adminAgent: TestAgent;
let playerACsrf: string;

let slotCounter = 0;
let paymentCounter = 0;

interface BookingOptions {
  player: TestUser;
  turf: { _id: Types.ObjectId };
  status: BookingStatus;
  amount: number;
  paymentStatus?: "unpaid" | "paid";
}

/** Inserts a slot + booking directly (the booking API itself is Stage 4). */
async function createBooking(options: BookingOptions) {
  slotCounter += 1;
  const hour = 7 + (slotCounter % 12);
  const start = String(hour).padStart(2, "0");
  const end = String(hour + 1).padStart(2, "0");

  const slot = await Slot.create({
    turf: options.turf._id,
    date: new Date(`${dateKeyOffset(3)}T00:00:00.000Z`),
    startTime: `${start}:00`,
    endTime: `${end}:00`,
    price: options.amount,
    status: "booked",
  });

  return Booking.create({
    user: options.player.id,
    turf: options.turf._id,
    slot: slot._id,
    status: options.status,
    totalAmount: options.amount,
    currency: "INR",
    paymentStatus: options.paymentStatus ?? "unpaid",
  });
}

/** Inserts a payment attempt for a booking (only "paid" money is counted). */
async function createPayment(
  booking: { _id: Types.ObjectId; user: Types.ObjectId },
  amount: number,
  status: PaymentStatus,
) {
  if (status === "paid") paymentCounter += 1;

  return Payment.create({
    booking: booking._id,
    user: booking.user,
    amount,
    currency: "INR",
    provider: "stripe",
    status,
    paidAt: status === "paid" ? new Date() : null,
    // Sparse unique index: only confirmed payments carry a transaction id.
    ...(status === "paid"
      ? { transactionId: `pi_test_stage6_${paymentCounter}` }
      : {}),
  });
}

before(async () => {
  ownerA = await createTestUser(ctx, {
    email: "owner-a@stage6.test",
    role: "owner",
    name: "Stage Six Owner A",
  });
  ownerB = await createTestUser(ctx, {
    email: "owner-b@stage6.test",
    role: "owner",
    name: "Stage Six Owner B",
  });
  admin = await createTestUser(ctx, {
    email: "admin@stage6.test",
    role: "admin",
    name: "Stage Six Admin",
  });
  playerA = await createTestUser(ctx, {
    email: "player-a@stage6.test",
    role: "player",
    name: "Stage Six Player A",
  });
  playerB = await createTestUser(ctx, {
    email: "player-b@stage6.test",
    role: "player",
    name: "Stage Six Player B",
  });
  emptyPlayer = await createTestUser(ctx, {
    email: "player-empty@stage6.test",
    role: "player",
    name: "Stage Six Empty Player",
  });

  const turfA = await insertTurf(ctx, ownerA.id, { name: "Stage Six Turf A" });
  const turfB = await insertTurf(ctx, ownerA.id, { name: "Stage Six Turf B" });
  const turfC = await insertTurf(ctx, ownerB.id, { name: "Stage Six Turf C" });

  // playerA — 3 bookings: one pending (failed payment), one approved (paid),
  // one completed (paid). Amount paid must be 1200 + 800 = 2000.
  const a1 = await createBooking({
    player: playerA,
    turf: turfA,
    status: "pending",
    amount: 1000,
  });
  await createPayment(a1, 1000, "failed");
  const a2 = await createBooking({
    player: playerA,
    turf: turfA,
    status: "approved",
    amount: 1200,
    paymentStatus: "paid",
  });
  await createPayment(a2, 1200, "paid");
  const a3 = await createBooking({
    player: playerA,
    turf: turfB,
    status: "completed",
    amount: 800,
    paymentStatus: "paid",
  });
  await createPayment(a3, 800, "paid");

  // playerB — 7 bookings (tests the 5-row "recent" limit) across both owners.
  const b1 = await createBooking({
    player: playerB,
    turf: turfA,
    status: "pending",
    amount: 500,
  });
  await createPayment(b1, 500, "pending");
  await createBooking({
    player: playerB,
    turf: turfA,
    status: "approved",
    amount: 600,
  });
  await createBooking({
    player: playerB,
    turf: turfA,
    status: "cancelled",
    amount: 700,
  });
  await createBooking({
    player: playerB,
    turf: turfA,
    status: "rejected",
    amount: 900,
  });
  const b5 = await createBooking({
    player: playerB,
    turf: turfC,
    status: "pending",
    amount: 500,
    paymentStatus: "paid",
  });
  await createPayment(b5, 500, "paid");
  const b6 = await createBooking({
    player: playerB,
    turf: turfC,
    status: "completed",
    amount: 300,
  });
  await createPayment(b6, 300, "refunded");
  await createBooking({
    player: playerB,
    turf: turfC,
    status: "approved",
    amount: 400,
  });

  ({ agent: playerAAgent, csrfToken: playerACsrf } = await loginAs(app, playerA.email));
  ({ agent: playerBAgent } = await loginAs(app, playerB.email));
  ({ agent: ownerAAgent } = await loginAs(app, ownerA.email));
  ({ agent: ownerBAgent } = await loginAs(app, ownerB.email));
  ({ agent: adminAgent } = await loginAs(app, admin.email));
});

interface DashboardPayload {
  role: string;
  title: string;
  message: string;
  upcoming: string[];
  user: Record<string, unknown>;
  stats: Record<string, number>;
  recent: {
    bookings?: {
      id: string;
      status: string;
      playerName: string | null;
      turfName: string;
    }[];
    users?: { id: string; email: string; role: string }[];
    payments?: { id: string; status: string }[];
  };
}

async function fetchDashboard(
  agent: TestAgent,
  role: "player" | "owner" | "admin",
): Promise<DashboardPayload> {
  const res = await agent.get(`/api/dashboard/${role}`).expect(200);
  assert.equal(res.body.success, true);
  return res.body.data as DashboardPayload;
}

// ---------------------------------------------------------------------------
// Access rules
// ---------------------------------------------------------------------------

test("each role can only open its own dashboard, guests get 401", async () => {
  const players = [
    { agent: playerAAgent, role: "player" as const },
    { agent: ownerAAgent, role: "owner" as const },
    { agent: adminAgent, role: "admin" as const },
  ];
  const allRoles = ["player", "owner", "admin"] as const;

  for (const entry of players) {
    for (const target of allRoles) {
      const res = await entry.agent.get(`/api/dashboard/${target}`);
      if (target === entry.role) {
        assert.equal(res.status, 200);
      } else {
        assert.equal(
          res.status,
          403,
          `${entry.role} must not read /dashboard/${target}`,
        );
        assert.equal(res.body.success, false);
      }
    }
  }

  const guest = await request(app).get("/api/dashboard/player");
  assert.equal(guest.status, 401);
});

// ---------------------------------------------------------------------------
// Player dashboard
// ---------------------------------------------------------------------------

test("player dashboard counts bookings and confirmed payments only", async () => {
  const data = await fetchDashboard(playerAAgent, "player");

  assert.equal(data.role, "player");
  assert.equal(data.title, "Player dashboard");
  assert.ok(Array.isArray(data.upcoming));
  assertNoSecrets(data.user);

  assert.deepEqual(data.stats, {
    totalBookings: 3,
    pendingBookings: 1,
    approvedBookings: 1,
    completedBookings: 1,
    totalAmountPaid: 2000, // the failed ₹1,000 attempt is never counted
  });

  const recent = data.recent.bookings ?? [];
  assert.equal(recent.length, 3);
  // Newest first, and the player's own list never needs their name repeated.
  assert.equal(recent[0].status, "completed");
  assert.equal(recent[0].playerName, null);
  assert.equal(recent[0].turfName, "Stage Six Turf B");
});

test("a player with no bookings gets zeros and an empty recent list", async () => {
  const { agent } = await loginAs(app, emptyPlayer.email);
  const data = await fetchDashboard(agent, "player");

  assert.deepEqual(data.stats, {
    totalBookings: 0,
    pendingBookings: 0,
    approvedBookings: 0,
    completedBookings: 0,
    totalAmountPaid: 0,
  });
  assert.deepEqual(data.recent.bookings, []);
});

test("player dashboard never counts another player's bookings", async () => {
  const data = await fetchDashboard(playerBAgent, "player");

  // playerB has 7 bookings but only the newest 5 are returned.
  assert.equal(data.stats.totalBookings, 7);
  assert.equal(data.stats.pendingBookings, 2);
  assert.equal(data.stats.approvedBookings, 2);
  assert.equal(data.stats.completedBookings, 1);
  assert.equal(data.stats.totalAmountPaid, 500); // refunded ₹300 excluded
  assert.equal((data.recent.bookings ?? []).length, 5);
});

// ---------------------------------------------------------------------------
// Owner dashboard
// ---------------------------------------------------------------------------

test("owner dashboard only counts own turfs and own bookings", async () => {
  const data = await fetchDashboard(ownerAAgent, "owner");

  assert.equal(data.title, "Owner dashboard");
  assertNoSecrets(data.user);

  assert.deepEqual(data.stats, {
    totalTurfs: 2, // ownerB's turf is not included
    totalBookings: 7, // 3 by playerA + 4 by playerB on turfA/turfB
    pendingRequests: 2,
    approvedBookings: 2,
    completedBookings: 1,
    totalEarnings: 2000, // confirmed payments only; pending ₹500 excluded
  });

  const recent = data.recent.bookings ?? [];
  assert.equal(recent.length, 5);
  // Owner lists show which player asked for the slot.
  assert.ok(recent.every((row) => row.playerName !== null));
});

test("second owner sees only their own numbers", async () => {
  const data = await fetchDashboard(ownerBAgent, "owner");

  assert.deepEqual(data.stats, {
    totalTurfs: 1,
    totalBookings: 3,
    pendingRequests: 1,
    approvedBookings: 1,
    completedBookings: 1,
    totalEarnings: 500, // refunded ₹300 is not earnings
  });
  assert.equal((data.recent.bookings ?? []).length, 3);
});

// ---------------------------------------------------------------------------
// Admin dashboard
// ---------------------------------------------------------------------------

test("admin dashboard aggregates the whole platform", async () => {
  const data = await fetchDashboard(adminAgent, "admin");

  assert.equal(data.title, "Admin dashboard");
  assertNoSecrets(data.user);

  assert.deepEqual(data.stats, {
    totalUsers: 6,
    totalPlayers: 3,
    totalOwners: 2,
    totalTurfs: 3,
    totalBookings: 10,
    pendingBookings: 3,
    approvedBookings: 3,
    completedBookings: 2,
    totalPayments: 3, // only the three confirmed payments
    totalRevenue: 2500, // 1200 + 800 + 500
  });

  assert.equal((data.recent.users ?? []).length, 5);
  assert.equal((data.recent.bookings ?? []).length, 5);
  // Six payments exist in total, so only the five newest are listed.
  assert.equal((data.recent.payments ?? []).length, 5);

  // Recent lists must never leak secrets either.
  for (const recentUser of data.recent.users ?? []) {
    assertNoSecrets(recentUser);
    assert.ok(["player", "owner", "admin"].includes(recentUser.role));
  }

  const validStatuses = ["pending", "paid", "failed", "refunded"];
  for (const payment of data.recent.payments ?? []) {
    assert.ok(validStatuses.includes(payment.status));
  }
});

// ---------------------------------------------------------------------------
// Live data (nothing is cached or hardcoded)
// ---------------------------------------------------------------------------

test("dashboard numbers update when new records are created", async () => {
  const beforeData = await fetchDashboard(playerAAgent, "player");
  assert.equal(beforeData.stats.totalBookings, 3);

  // Book a fresh slot through the real API, then re-read the dashboard.
  const turf = await insertTurf(ctx, ownerA.id, { name: "Stage Six Live Turf" });
  const slot = await Slot.create({
    turf: turf._id,
    date: new Date(`${dateKeyOffset(4)}T00:00:00.000Z`),
    startTime: "18:00",
    endTime: "19:00",
    price: 1500,
    status: "available",
  });

  const res = await postWithCsrf(
    playerAAgent,
    "/api/bookings",
    { slotId: String(slot._id) },
    playerACsrf,
  );
  assert.equal(res.status, 201, JSON.stringify(res.body));

  const afterData = await fetchDashboard(playerAAgent, "player");
  assert.equal(afterData.stats.totalBookings, 4);
  assert.equal(afterData.stats.pendingBookings, 2);
});
