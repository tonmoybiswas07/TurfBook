/**
 * Stage 5 — Stripe sandbox payment tests.
 *
 * Everything runs offline: the Stripe client is replaced with a fake whose
 * `checkout.sessions.create/retrieve` never touch the network, while webhook
 * signatures are produced and verified with the REAL Stripe crypto helpers
 * (pure functions, no network).
 */
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import Stripe from "stripe";
import {
  fetchCsrf,
  loginAs,
  postWithCsrf,
  startTestApp,
  type TestAgent,
} from "./helpers.js";
import { dateKeyOffset } from "./bookingTestUtils.js";
import { createTestUser, insertTurf, type TestUser } from "./turfTestUtils.js";

const WEBHOOK_SECRET = "whsec_turfbook_stage5_test_secret";

const ctx = await startTestApp({
  STRIPE_SECRET_KEY: "sk_test_turfbook_stage5_dummy",
  STRIPE_WEBHOOK_SECRET: WEBHOOK_SECRET,
});
after(async () => {
  await ctx.close();
});

const { app, models, env } = ctx;
const { Slot, Booking, Payment } = models;

// ---------------------------------------------------------------------------
// Fake Stripe checkout sessions (no network)
// ---------------------------------------------------------------------------

interface FakeCheckoutSession {
  id: string;
  object: "checkout.session";
  status: string;
  payment_status: string;
  amount_total: number;
  currency: string;
  payment_intent: string | null;
  metadata: Record<string, string>;
  client_reference_id: string | null;
  url: string | null;
}

const fakeSessions = new Map<string, FakeCheckoutSession>();
let createdSessionCount = 0;
let sessionCounter = 0;
let eventCounter = 0;

function buildFakeStripe(): Stripe {
  const stripe = new Stripe(env.STRIPE_SECRET_KEY);

  const create = async (
    params: Stripe.Checkout.SessionCreateParams,
  ): Promise<Stripe.Checkout.Session> => {
    createdSessionCount += 1;
    sessionCounter += 1;
    const id = `cs_test_fake${sessionCounter}`;
    const priceData = params.line_items?.[0]?.price_data;
    const session: FakeCheckoutSession = {
      id,
      object: "checkout.session",
      status: "open",
      payment_status: "unpaid",
      amount_total: priceData?.unit_amount ?? 0,
      currency: priceData?.currency ?? "inr",
      payment_intent: null,
      metadata: Object.fromEntries(
        Object.entries(params.metadata ?? {}).map(([key, value]) => [
          key,
          String(value),
        ]),
      ),
      client_reference_id: params.client_reference_id ?? null,
      url: `https://checkout.stripe.com/c/pay/${id}`,
    };
    fakeSessions.set(id, session);
    return session as unknown as Stripe.Checkout.Session;
  };

  const retrieve = async (id: string): Promise<Stripe.Checkout.Session> => {
    const found = fakeSessions.get(id);
    if (!found) throw new Error(`No such checkout session: ${id}`);
    return found as unknown as Stripe.Checkout.Session;
  };

  (stripe.checkout.sessions as unknown as { create: unknown }).create = create;
  (stripe.checkout.sessions as unknown as { retrieve: unknown }).retrieve =
    retrieve;

  return stripe;
}

// ---------------------------------------------------------------------------
// Fixtures and helpers
// ---------------------------------------------------------------------------

let owner: TestUser;
let admin: TestUser;
let player1: TestUser;
let player2: TestUser;
let ownerAgent: TestAgent;
let adminAgent: TestAgent;
let player1Agent: TestAgent;
let player2Agent: TestAgent;
let ownerCsrf: string;
let adminCsrf: string;
let player1Csrf: string;
let player2Csrf: string;

before(async () => {
  const { setStripeForTests } = await import("../config/stripe.js");
  setStripeForTests(buildFakeStripe());

  owner = await createTestUser(ctx, {
    email: "owner@payments.test",
    role: "owner",
    name: "Payments Owner",
  });
  admin = await createTestUser(ctx, {
    email: "admin@payments.test",
    role: "admin",
    name: "Payments Admin",
  });
  player1 = await createTestUser(ctx, {
    email: "player1@payments.test",
    role: "player",
    name: "Payment Player One",
  });
  player2 = await createTestUser(ctx, {
    email: "player2@payments.test",
    role: "player",
    name: "Payment Player Two",
  });

  ({ agent: ownerAgent, csrfToken: ownerCsrf } = await loginAs(app, owner.email));
  ({ agent: adminAgent, csrfToken: adminCsrf } = await loginAs(app, admin.email));
  ({ agent: player1Agent, csrfToken: player1Csrf } = await loginAs(app, player1.email));
  ({ agent: player2Agent, csrfToken: player2Csrf } = await loginAs(app, player2.email));
});

let turfCounter = 0;

/** Books a fresh 07:00–08:00 slot (₹1,000) for the given player. */
async function createBookingFor(
  agent: TestAgent,
  csrfToken: string,
): Promise<Record<string, string>> {
  turfCounter += 1;
  const turf = await insertTurf(ctx, owner.id, {
    name: `Payments Turf ${turfCounter}`,
    pricePerHour: 1200,
    openTime: "06:00",
    closeTime: "23:00",
  });
  const slot = await Slot.create({
    turf: turf._id,
    date: new Date(`${dateKeyOffset(3)}T00:00:00.000Z`),
    startTime: "07:00",
    endTime: "08:00",
    price: 1000,
    status: "available",
  });

  const res = await postWithCsrf(
    agent,
    "/api/bookings",
    { slotId: String(slot._id) },
    csrfToken,
  );
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.data.booking as Record<string, string>;
}

interface CheckoutData {
  payment: {
    id: string;
    bookingId: string;
    userId: string;
    amount: number;
    currency: string;
    status: string;
    transactionId: string | null;
  };
  url: string;
}

function readCheckout(res: request.Response): CheckoutData {
  return res.body.data as CheckoutData;
}

/** POST /api/payments/checkout for a player (extra fields test strictness). */
function startCheckout(
  agent: TestAgent,
  csrfToken: string,
  bookingId: string,
  extra: Record<string, unknown> = {},
): request.Test {
  return postWithCsrf(
    agent,
    "/api/payments/checkout",
    { bookingId, ...extra },
    csrfToken,
  );
}

interface WebhookOptions {
  /** `null` omits the header entirely; a string is sent verbatim. */
  signature?: string | null;
}

/** Sends a signed Stripe webhook payload (raw JSON body, no cookies/CSRF). */
function sendWebhook(payload: unknown, options: WebhookOptions = {}) {
  const raw = JSON.stringify(payload);
  const signature =
    options.signature === undefined
      ? Stripe.webhooks.generateTestHeaderString({
          payload: raw,
          secret: WEBHOOK_SECRET,
        })
      : options.signature;

  const req = request(app)
    .post("/api/payments/webhook")
    .set("Content-Type", "application/json");
  if (signature !== null) req.set("Stripe-Signature", signature);
  return req.send(raw);
}

/** Builds a minimal but realistic Stripe Checkout event. */
function checkoutEvent(
  type: "checkout.session.completed" | "checkout.session.expired",
  session: Partial<FakeCheckoutSession> & { id: string },
): Record<string, unknown> {
  eventCounter += 1;
  return {
    id: `evt_test_${eventCounter}`,
    object: "event",
    type,
    data: { object: { object: "checkout.session", ...session } },
  };
}

/** The session as Stripe would send it back, based on our stored record. */
async function sessionForPayment(
  paymentId: string,
  overrides: Partial<FakeCheckoutSession> = {},
): Promise<Partial<FakeCheckoutSession> & { id: string }> {
  const payment = await Payment.findById(paymentId);
  assert.ok(payment, "payment record must exist before the webhook fires");
  return {
    id: payment.providerPaymentId ?? "cs_test_missing",
    status: "complete",
    payment_status: "paid",
    amount_total: Math.round(payment.amount * 100),
    currency: payment.currency.toLowerCase(),
    payment_intent: "pi_test_123",
    metadata: {
      bookingId: payment.booking.toString(),
      paymentId: payment._id.toString(),
      userId: payment.user.toString(),
    },
    client_reference_id: payment.booking.toString(),
    url: null,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Payment creation
// ---------------------------------------------------------------------------

test("player checkout creates a server-priced pending payment and a Stripe session", async () => {
  const booking = await createBookingFor(player1Agent, player1Csrf);

  const res = await startCheckout(player1Agent, player1Csrf, booking.id);
  assert.equal(res.status, 201, JSON.stringify(res.body));

  const data = readCheckout(res);
  assert.match(data.url, /^https:\/\/checkout\.stripe\.com\//);
  assert.ok(
    data.url.includes("/payments/success") === false,
    "the checkout URL itself points at Stripe, not our success page",
  );
  assert.equal(data.payment.status, "pending");
  assert.equal(data.payment.amount, 1000, "amount comes from the slot price");
  assert.equal(data.payment.currency, "INR");
  assert.equal(data.payment.transactionId, null);
  assert.equal(data.payment.bookingId, booking.id);

  const record = await Payment.findById(data.payment.id);
  assert.ok(record);
  assert.equal(record.amount, 1000);
  assert.equal(record.currency, "INR");
  assert.equal(record.status, "pending");
  assert.match(record.providerPaymentId ?? "", /^cs_test_/);
  assert.equal(record.paidAt, null);

  // Success URL points at our page and carries the payment id for the status
  // check — it is only a convenience, never proof of payment.
  const session = fakeSessions.get(record.providerPaymentId ?? "");
  assert.ok(session);
  assert.equal(session.amount_total, 100000, "₹1,000 = 100000 paise");
  assert.equal(session.currency, "inr");

  // The booking itself stays unpaid until the webhook confirms payment.
  const stored = await Booking.findById(booking.id);
  assert.equal(stored?.paymentStatus, "unpaid");
});

test("checkout rejects amount/currency tampering (strict body, server price)", async () => {
  const booking = await createBookingFor(player1Agent, player1Csrf);

  const res = await startCheckout(player1Agent, player1Csrf, booking.id, {
    amount: 1,
    currency: "USD",
    status: "paid",
  });
  assert.equal(res.status, 400, JSON.stringify(res.body));

  const records = await Payment.find({ booking: booking.id });
  assert.equal(records.length, 0, "no payment may be created for a rejected request");
});

test("repeated Pay Now clicks reuse the open session instead of charging twice", async () => {
  const booking = await createBookingFor(player1Agent, player1Csrf);
  const before = createdSessionCount;

  const first = await startCheckout(player1Agent, player1Csrf, booking.id);
  assert.equal(first.status, 201, JSON.stringify(first.body));
  const second = await startCheckout(player1Agent, player1Csrf, booking.id);
  assert.equal(second.status, 201, JSON.stringify(second.body));

  assert.equal(readCheckout(second).url, readCheckout(first).url, "same open session");
  assert.equal(createdSessionCount, before + 1, "only one session was created");

  const records = await Payment.find({ booking: booking.id });
  assert.equal(records.length, 1, "one payment record per booking");
});

test("checkout is blocked while Stripe already holds a completed session", async () => {
  const booking = await createBookingFor(player1Agent, player1Csrf);
  const checkout = await startCheckout(player1Agent, player1Csrf, booking.id);
  const data = readCheckout(checkout);

  // Simulate "the player paid, but the webhook has not arrived yet".
  const record = await Payment.findById(data.payment.id);
  assert.ok(record);
  const stored = fakeSessions.get(record.providerPaymentId ?? "");
  assert.ok(stored);
  stored.status = "complete";
  stored.payment_status = "paid";

  const blocked = await startCheckout(player1Agent, player1Csrf, booking.id);
  assert.equal(blocked.status, 409, JSON.stringify(blocked.body));

  const fresh = await Booking.findById(booking.id);
  assert.equal(fresh?.paymentStatus, "unpaid", "still unpaid until the webhook");
});

// ---------------------------------------------------------------------------
// Authorization
// ---------------------------------------------------------------------------

test("unauthorized payment attempts are rejected", async () => {
  const booking = await createBookingFor(player1Agent, player1Csrf);

  // 1. Not logged in (valid CSRF, no session cookie).
  const guest = request.agent(app);
  const guestCsrf = await fetchCsrf(guest);
  const noSession = await postWithCsrf(
    guest,
    "/api/payments/checkout",
    { bookingId: booking.id },
    guestCsrf,
  );
  assert.equal(noSession.status, 401);

  // 2. Another player trying to pay someone else's booking.
  const otherPlayer = await startCheckout(player2Agent, player2Csrf, booking.id);
  assert.equal(otherPlayer.status, 403);

  // 3. Owners and admins are not payers.
  const ownerPay = await startCheckout(ownerAgent, ownerCsrf, booking.id);
  assert.equal(ownerPay.status, 403);
  const adminPay = await startCheckout(adminAgent, adminCsrf, booking.id);
  assert.equal(adminPay.status, 403);

  // 4. Booking id that does not exist / is malformed.
  const missing = await startCheckout(
    player1Agent,
    player1Csrf,
    "000000000000000000000000",
  );
  assert.equal(missing.status, 404);
  const malformed = await startCheckout(player1Agent, player1Csrf, "not-an-id");
  assert.equal(malformed.status, 400);

  // Nothing was written for any of these attempts.
  const records = await Payment.find({ booking: booking.id });
  assert.equal(records.length, 0);
});

// ---------------------------------------------------------------------------
// Webhook verification
// ---------------------------------------------------------------------------

test("verified checkout.session.completed marks the payment and booking paid", async () => {
  const booking = await createBookingFor(player1Agent, player1Csrf);
  const checkout = await startCheckout(player1Agent, player1Csrf, booking.id);
  const data = readCheckout(checkout);

  const event = checkoutEvent(
    "checkout.session.completed",
    await sessionForPayment(data.payment.id),
  );

  // No cookies and no CSRF header: the webhook authenticates by signature.
  const res = await sendWebhook(event);
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.data.handled, true);

  const paid = await Payment.findById(data.payment.id);
  assert.ok(paid);
  assert.equal(paid.status, "paid");
  assert.equal(paid.transactionId, "pi_test_123");
  assert.ok(paid.paidAt instanceof Date);

  const stored = await Booking.findById(booking.id);
  assert.equal(stored?.paymentStatus, "paid");

  // The API now reports the booking as paid to its player.
  const detail = await player1Agent.get(`/api/bookings/${booking.id}`).expect(200);
  assert.equal(detail.body.data.booking.paymentStatus, "paid");

  // And a second checkout is impossible (duplicate payments prevented).
  const again = await startCheckout(player1Agent, player1Csrf, booking.id);
  assert.equal(again.status, 409);
});

test("duplicate webhook events are idempotent", async () => {
  // Re-use the paid payment from the previous test.
  const paid = await Payment.findOne({ status: "paid", user: player1.id });
  assert.ok(paid, "a paid payment must exist from the previous test");
  const paidAtBefore = paid.paidAt?.getTime();
  const updatedAtBefore = paid.updatedAt.getTime();

  const event = checkoutEvent(
    "checkout.session.completed",
    await sessionForPayment(paid._id.toString()),
  );

  const res = await sendWebhook(event);
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.data.handled, false);
  assert.match(res.body.data.message, /already recorded/i);

  const after = await Payment.findById(paid._id);
  assert.ok(after);
  assert.equal(after.status, "paid");
  assert.equal(after.paidAt?.getTime(), paidAtBefore, "paidAt must not change");
  assert.equal(after.updatedAt.getTime(), updatedAtBefore, "no second write");
});

test("invalid webhook signatures are rejected without changing any data", async () => {
  const booking = await createBookingFor(player1Agent, player1Csrf);
  const checkout = await startCheckout(player1Agent, player1Csrf, booking.id);
  const data = readCheckout(checkout);
  const event = checkoutEvent(
    "checkout.session.completed",
    await sessionForPayment(data.payment.id),
  );

  // Wrong signature value.
  const bad = await sendWebhook(event, { signature: "t=1700000000,v1=deadbeef" });
  assert.equal(bad.status, 400);

  // Signature header missing entirely.
  const missing = await sendWebhook(event, { signature: null });
  assert.equal(missing.status, 400);

  // Tampered payload with a signature that no longer matches.
  const raw = JSON.stringify(event);
  const tampered = raw.replace("checkout.session.completed", "checkout.session.completed ");
  const tamperedSignature = Stripe.webhooks.generateTestHeaderString({
    payload: raw,
    secret: WEBHOOK_SECRET,
  });
  const forged = request(app)
    .post("/api/payments/webhook")
    .set("Content-Type", "application/json")
    .set("Stripe-Signature", tamperedSignature)
    .send(tampered);
  assert.equal((await forged).status, 400);

  const payment = await Payment.findById(data.payment.id);
  assert.equal(payment?.status, "pending", "a bad signature must change nothing");
  const stored = await Booking.findById(booking.id);
  assert.equal(stored?.paymentStatus, "unpaid");
});

test("payment amount mismatch is rejected and the payment stays pending", async () => {
  const booking = await createBookingFor(player1Agent, player1Csrf);
  const checkout = await startCheckout(player1Agent, player1Csrf, booking.id);
  const data = readCheckout(checkout);

  // Stripe reports half the amount we expect (simulates tampering/config bug).
  const event = checkoutEvent(
    "checkout.session.completed",
    await sessionForPayment(data.payment.id, { amount_total: 50000 }),
  );

  const res = await sendWebhook(event);
  assert.equal(res.status, 400, JSON.stringify(res.body));
  assert.match(res.body.message, /amount mismatch/i);

  const payment = await Payment.findById(data.payment.id);
  assert.equal(payment?.status, "pending");
  assert.equal(payment?.paidAt, null);
  const stored = await Booking.findById(booking.id);
  assert.equal(stored?.paymentStatus, "unpaid");
});

test("payment currency mismatch is rejected", async () => {
  const booking = await createBookingFor(player1Agent, player1Csrf);
  const checkout = await startCheckout(player1Agent, player1Csrf, booking.id);
  const data = readCheckout(checkout);

  const event = checkoutEvent(
    "checkout.session.completed",
    await sessionForPayment(data.payment.id, { currency: "usd" }),
  );

  const res = await sendWebhook(event);
  assert.equal(res.status, 400);
  assert.match(res.body.message, /currency mismatch/i);

  const payment = await Payment.findById(data.payment.id);
  assert.equal(payment?.status, "pending");
});

test("cancelled (expired) checkout fails the attempt and allows a fresh one", async () => {
  const booking = await createBookingFor(player1Agent, player1Csrf);
  const checkout = await startCheckout(player1Agent, player1Csrf, booking.id);
  const data = readCheckout(checkout);

  const expiredEvent = checkoutEvent(
    "checkout.session.expired",
    await sessionForPayment(data.payment.id, {
      status: "expired",
      payment_status: "unpaid",
      url: null,
    }),
  );
  const res = await sendWebhook(expiredEvent);
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.data.handled, true);

  const attempt = await Payment.findById(data.payment.id);
  assert.equal(attempt?.status, "failed", "a cancelled checkout marks the attempt failed");
  const stored = await Booking.findById(booking.id);
  assert.equal(stored?.paymentStatus, "unpaid", "a cancelled payment never pays");

  // The player can start over: a new session is created and recorded.
  const retry = await startCheckout(player1Agent, player1Csrf, booking.id);
  assert.equal(retry.status, 201, JSON.stringify(retry.body));
  const retryData = readCheckout(retry);
  assert.notEqual(retryData.url, data.url, "a fresh session is used");
  assert.equal(retryData.payment.status, "pending");

  const refreshed = await Payment.findById(retryData.payment.id);
  assert.equal(refreshed?.status, "pending");
  assert.notEqual(refreshed?.providerPaymentId, attempt?.providerPaymentId);
});

test("unknown event types are acknowledged but change nothing", async () => {
  const event = checkoutEvent("checkout.session.expired", {
    id: "cs_test_never_seen",
  });
  // Force a type the service does not handle.
  event.type = "payment_intent.succeeded";

  const res = await sendWebhook(event);
  assert.equal(res.status, 200);
  assert.equal(res.body.data.handled, false);
});

// ---------------------------------------------------------------------------
// Payment history and records
// ---------------------------------------------------------------------------

test("players only see their own payment history", async () => {
  const mine = await player1Agent.get("/api/payments").expect(200);
  const payments = mine.body.data.payments as Array<{ userId: string }>;
  assert.ok(payments.length > 0, "player1 has payments from earlier tests");
  assert.ok(
    payments.every((payment) => payment.userId === player1.id),
    "a player must never see another user's payments",
  );
  assert.ok(mine.body.data.summary.total >= 1);

  const theirs = await player2Agent.get("/api/payments").expect(200);
  assert.equal(theirs.body.data.pagination.total, 0);

  // Status filter works and only returns matching records.
  const paid = await player1Agent.get("/api/payments?status=paid").expect(200);
  const paidRows = paid.body.data.payments as Array<{ status: string }>;
  assert.ok(paidRows.length > 0);
  assert.ok(paidRows.every((row) => row.status === "paid"));

  const badFilter = await player1Agent.get("/api/payments?status=nope").expect(400);
  assert.equal(badFilter.body.success, false);
});

test("admins can list every payment; owners and players cannot", async () => {
  const all = await adminAgent.get("/api/payments/manage").expect(200);
  const rows = all.body.data.payments as Array<{ userId: string }>;
  assert.ok(rows.length > 0);
  assert.ok(rows.some((row) => row.userId === player1.id));

  await ownerAgent.get("/api/payments/manage").expect(403);
  await player1Agent.get("/api/payments/manage").expect(403);

  // Guests are rejected before any role check.
  const guest = request.agent(app);
  await guest.get("/api/payments/manage").expect(401);
});

test("a single payment is visible to its owner and admins only", async () => {
  const payment = await Payment.findOne({ user: player1.id, status: "paid" });
  assert.ok(payment);
  const id = payment._id.toString();

  const own = await player1Agent.get(`/api/payments/${id}`).expect(200);
  assert.equal(own.body.data.payment.id, id);
  assert.ok(own.body.data.payment.booking, "the booking summary is populated");
  assert.equal(own.body.data.payment.booking.turfName.includes("Payments Turf"), true);

  await player2Agent.get(`/api/payments/${id}`).expect(403);
  await adminAgent.get(`/api/payments/${id}`).expect(200);

  await player1Agent.get("/api/payments/not-an-id").expect(400);
  await player1Agent
    .get("/api/payments/000000000000000000000000")
    .expect(404);
});

test("booking payment lookup returns the latest attempt for the player", async () => {
  const booking = await createBookingFor(player1Agent, player1Csrf);
  const checkout = await startCheckout(player1Agent, player1Csrf, booking.id);
  const data = readCheckout(checkout);

  const own = await player1Agent
    .get(`/api/payments/booking/${booking.id}`)
    .expect(200);
  assert.equal(own.body.data.payment.id, data.payment.id);
  assert.equal(own.body.data.payment.status, "pending");

  // Someone else's booking is off limits, even for a logged-in player.
  await player2Agent
    .get(`/api/payments/booking/${booking.id}`)
    .expect(403);

  // Admins may inspect any booking's payments.
  await adminAgent.get(`/api/payments/booking/${booking.id}`).expect(200);

  // A booking without attempts answers 200 with null (not an error).
  const emptyBooking = await createBookingFor(player1Agent, player1Csrf);
  const empty = await player1Agent
    .get(`/api/payments/booking/${emptyBooking.id}`)
    .expect(200);
  assert.equal(empty.body.data.payment, null);

  await player1Agent
    .get("/api/payments/booking/000000000000000000000000")
    .expect(404);
});
