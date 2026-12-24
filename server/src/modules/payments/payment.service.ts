import type Stripe from "stripe";
import { Types, type QueryFilter } from "mongoose";import { env } from "../../config/env.js";
import { getStripe, hasStripeSecretKey } from "../../config/stripe.js";
import {
  PAYABLE_BOOKING_STATUSES,
  type BookingStatus,
  type PaymentStatus,
} from "../../constants/booking.js";
import { Booking } from "../../models/Booking.js";
import { Payment, type IPayment, type PaymentDocument } from "../../models/Payment.js";
import { AppError } from "../../utils/AppError.js";
import { toPublicPayment, refId, type PublicPayment } from "../../utils/publicPayment.js";
import type { PublicUser } from "../../utils/publicUser.js";
import type { PaymentListQuery } from "./payment.validation.js";

// ---------------------------------------------------------------------------
// Shared shapes
// ---------------------------------------------------------------------------

export interface PaymentPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface PaymentSummary {
  total: number;
  pending: number;
  paid: number;
  failed: number;
  refunded: number;
}

export interface PaymentListResult {
  payments: PublicPayment[];
  pagination: PaymentPagination;
  summary: PaymentSummary;
}

export interface CheckoutResult {
  payment: PublicPayment;
  /** Stripe Checkout URL — the browser is redirected here to pay. */
  url: string;
}

export interface WebhookResult {
  handled: boolean;
  message: string;
}

/** Populated booking reference: turf name + slot window for receipts. */
const POPULATE_BOOKING = {
  path: "booking",
  select: "status paymentStatus totalAmount currency",
  populate: [
    { path: "turf", select: "name" },
    { path: "slot", select: "date startTime endTime" },
  ],
};

const POPULATE_USER = { path: "user", select: "name email" } as const;

interface PopulatedSlot {
  date: Date;
  startTime: string;
  endTime: string;
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

/** Payments are unusable until a Stripe test key is configured. */
function assertStripeReady(): void {
  if (!hasStripeSecretKey()) {
    throw new AppError(
      503,
      "Online payments are not configured on the server. Add STRIPE_SECRET_KEY to server/.env (Stripe test mode).",
    );
  }
}

/**
 * Converts a major-unit amount (₹1,200) into Stripe's minor unit (120000
 * paise). Every currency TurfBook books in uses two decimal places.
 */
function toMinorUnits(amount: number): number {
  return Math.round(amount * 100);
}

/** Stripe PaymentIntent id from a Checkout session (`pi_…`), when present. */
function paymentIntentId(session: Stripe.Checkout.Session): string | undefined {
  const intent = session.payment_intent;
  if (typeof intent === "string") return intent;
  if (intent && typeof intent === "object" && "id" in intent) return intent.id;
  return undefined;
}

function buildPagination(page: number, limit: number, total: number): PaymentPagination {
  const totalPages = Math.ceil(total / limit);
  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  };
}

/** Counts payments per status for the filter chips. */
async function getSummary(filter: QueryFilter<IPayment>): Promise<PaymentSummary> {
  const summary: PaymentSummary = {
    total: 0,
    pending: 0,
    paid: 0,
    failed: 0,
    refunded: 0,
  };

  const rows = await Payment.aggregate<{ _id: PaymentStatus; count: number }>([
    { $match: filter },
    { $group: { _id: "$status", count: { $sum: 1 } } },
  ]);

  for (const row of rows) {
    if (row._id in summary) {
      summary[row._id] = row.count;
      summary.total += row.count;
    }
  }

  return summary;
}

// ---------------------------------------------------------------------------
// Payment creation (player → Stripe Checkout)
// ---------------------------------------------------------------------------

/**
 * POST /api/payments/checkout — starts a Stripe Checkout session for one of
 * the player's own eligible bookings.
 *
 * Security rules enforced here:
 *   - only the booking's owner (a player) can pay;
 *   - the amount always comes from the booking record, never the request;
 *   - a booking that is already paid can never start a second checkout;
 *   - an open Checkout session is re-used, so repeated clicks cannot create
 *     two charges for the same booking.
 */
export async function createCheckoutSession(
  bookingId: string,
  user: PublicUser,
): Promise<CheckoutResult> {
  if (user.role !== "player") {
    throw new AppError(403, "Only player accounts can pay for bookings.");
  }
  assertStripeReady();

  const booking = await Booking.findById(bookingId)
    .populate("turf", "name")
    .populate("slot", "date startTime endTime");

  if (!booking) throw new AppError(404, "Booking not found.");
  if (booking.user.toString() !== user.id) {
    throw new AppError(403, "You can only pay for your own bookings.");
  }
  const payable = PAYABLE_BOOKING_STATUSES as readonly BookingStatus[];
  if (!payable.includes(booking.status)) {
    throw new AppError(409, "This booking can no longer be paid for.");
  }
  if (booking.paymentStatus === "paid") {
    throw new AppError(409, "This booking has already been paid for.");
  }

  // The price always comes from the stored booking — the client cannot send
  // (or change) an amount.
  const amount = booking.totalAmount;
  if (!(amount > 0)) {
    throw new AppError(409, "This booking does not require an online payment.");
  }

  const attempts = await Payment.find({ booking: booking._id }).sort({
    createdAt: -1,
  });

  if (attempts.some((attempt) => attempt.status === "paid")) {
    throw new AppError(409, "This booking has already been paid for.");
  }

  const stripe = getStripe();
  const reusable =
    attempts.find(
      (attempt) => attempt.status === "pending" || attempt.status === "failed",
    ) ?? null;

  // Re-use an open Checkout session so clicking "Pay now" twice can never
  // start a second charge for the same booking.
  if (reusable?.status === "pending" && reusable.providerPaymentId) {
    let existing: Stripe.Checkout.Session | null;
    try {
      existing = await stripe.checkout.sessions.retrieve(
        reusable.providerPaymentId,
      );
    } catch {
      // The session was deleted or never existed — create a fresh one.
      existing = null;
    }

    if (existing?.status === "open" && existing.url) {
      return { payment: toPublicPayment(reusable), url: existing.url };
    }
    if (existing?.status === "complete") {
      // Stripe already holds the payment; the webhook just has not landed yet.
      // Starting a new session here could charge the player twice.
      throw new AppError(
        409,
        "This payment is still being confirmed. Please refresh this page in a moment.",
      );
    }
    // "expired" (or missing) session → fall through and create a new one.
  }

  const rawTurf = booking.turf as unknown;
  const turfName =
    typeof rawTurf === "object" &&
    rawTurf !== null &&
    "name" in rawTurf &&
    typeof (rawTurf as { name: unknown }).name === "string"
      ? (rawTurf as { name: string }).name
      : "Turf booking";

  // The slot is only a real slot when it was populated (an ObjectId would
  // never carry startTime), so guard the property before reading it.
  const rawSlot = booking.slot as unknown;
  const slot =
    typeof rawSlot === "object" &&
    rawSlot !== null &&
    "startTime" in rawSlot &&
    "date" in rawSlot &&
    (rawSlot as PopulatedSlot).date instanceof Date
      ? (rawSlot as PopulatedSlot)
      : null;

  const reference = booking._id.toString().slice(-6).toUpperCase();
  const slotLabel = slot
    ? ` · ${slot.date.toISOString().slice(0, 10)} ${slot.startTime}–${slot.endTime}`
    : "";

  // Save (or refresh) the pending payment record BEFORE creating the session,
  // because its id goes into the session metadata and the success URL.
  const payment: PaymentDocument = reusable ?? (await Payment.create({
    booking: booking._id,
    user: booking.user,
    amount,
    currency: booking.currency,
    provider: "stripe",
    status: "pending",
  }));

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    client_reference_id: booking._id.toString(),
    customer_email: user.email,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: booking.currency.toLowerCase(),
          unit_amount: toMinorUnits(amount),
          product_data: {
            name: `TurfBook booking #${reference}`,
            description: `${turfName}${slotLabel}`,
          },
        },
      },
    ],
    // The webhook re-reads these to match the event back to our records.
    metadata: {
      bookingId: booking._id.toString(),
      paymentId: payment._id.toString(),
      userId: user.id,
    },
    success_url: `${env.CLIENT_URL}/payments/success?paymentId=${payment._id.toString()}`,
    cancel_url: `${env.CLIENT_URL}/payments/cancelled?bookingId=${booking._id.toString()}`,
  });

  if (!session.url) {
    throw new AppError(502, "Stripe did not return a checkout URL. Please try again.");
  }

  payment.providerPaymentId = session.id;
  payment.amount = amount;
  payment.currency = booking.currency;
  payment.status = "pending";
  await payment.save();

  return { payment: toPublicPayment(payment), url: session.url };
}

// ---------------------------------------------------------------------------
// Payment reads
// ---------------------------------------------------------------------------

async function listPayments(
  query: PaymentListQuery,
  scopeFilter: QueryFilter<IPayment>,
): Promise<PaymentListResult> {
  const listFilter: QueryFilter<IPayment> = { ...scopeFilter };
  if (query.status !== "all") listFilter.status = query.status as PaymentStatus;

  const skip = (query.page - 1) * query.limit;

  const [payments, total, summary] = await Promise.all([
    Payment.find(listFilter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(query.limit)
      .populate(POPULATE_BOOKING)
      .populate(POPULATE_USER),
    Payment.countDocuments(listFilter),
    getSummary(scopeFilter),
  ]);

  return {
    payments: payments.map(toPublicPayment),
    pagination: buildPagination(query.page, query.limit, total),
    summary,
  };
}

/** GET /api/payments — the signed-in user's own payment history. */
export async function listMyPayments(
  query: PaymentListQuery,
  user: PublicUser,
): Promise<PaymentListResult> {
  return listPayments(query, { user: new Types.ObjectId(user.id) });
}

/** GET /api/payments/manage — every payment record (admin only). */
export async function listAllPayments(query: PaymentListQuery): Promise<PaymentListResult> {
  return listPayments(query, {});
}

/** GET /api/payments/:id — one payment for its owner (or an admin). */
export async function getPayment(
  paymentId: string,
  user: PublicUser,
): Promise<PublicPayment> {
  const payment = await Payment.findById(paymentId)
    .populate(POPULATE_BOOKING)
    .populate(POPULATE_USER);

  if (!payment) throw new AppError(404, "Payment not found.");
  // `payment.user` is populated here, so read the id defensively instead of
  // calling toString() on the populated document.
  const payerId = refId(payment.user);
  if (user.role !== "admin" && payerId !== user.id) {
    throw new AppError(403, "You do not have permission to view this payment.");
  }

  return toPublicPayment(payment);
}

/**
 * GET /api/payments/booking/:bookingId — the latest payment attempt for one
 * booking (its player or an admin). Returns null when nothing was attempted.
 */
export async function getBookingPayment(
  bookingId: string,
  user: PublicUser,
): Promise<PublicPayment | null> {
  const booking = await Booking.findById(bookingId).select("user");
  if (!booking) throw new AppError(404, "Booking not found.");
  if (user.role !== "admin" && booking.user.toString() !== user.id) {
    throw new AppError(403, "You do not have permission to view this booking's payments.");
  }

  const payment = await Payment.findOne({ booking: booking._id })
    .sort({ createdAt: -1 })
    .populate(POPULATE_BOOKING)
    .populate(POPULATE_USER);

  return payment ? toPublicPayment(payment) : null;
}

/**
 * The newest payment records, fully populated — used by the admin dashboard
 * "recent activity" list (Stage 6).
 */
export async function getRecentPayments(limit = 5): Promise<PublicPayment[]> {
  const payments = await Payment.find({})
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit)
    .populate(POPULATE_BOOKING)
    .populate(POPULATE_USER);

  return payments.map(toPublicPayment);
}

// ---------------------------------------------------------------------------
// Webhook verification (Stripe → server)
// ---------------------------------------------------------------------------

/** Finds our payment record for a Checkout session (metadata first). */
async function findPaymentForSession(
  session: Stripe.Checkout.Session,
): Promise<PaymentDocument | null> {
  const metadataPaymentId = session.metadata?.paymentId;
  if (metadataPaymentId && /^[0-9a-fA-F]{24}$/.test(metadataPaymentId)) {
    const byMetadata = await Payment.findById(metadataPaymentId);
    if (byMetadata) return byMetadata;
  }

  const bySession = await Payment.findOne({ providerPaymentId: session.id });
  return bySession;
}

/**
 * `checkout.session.completed` — the only event that can mark a payment as
 * paid. Everything is re-verified against our own records first:
 * payment status, amount, currency and booking link. The browser redirect
 * after checkout is NEVER treated as proof of payment.
 */
async function processCompletedSession(
  session: Stripe.Checkout.Session,
): Promise<WebhookResult> {
  if (session.payment_status !== "paid") {
    return { handled: false, message: "Checkout session is not paid yet." };
  }

  const payment = await findPaymentForSession(session);
  if (!payment) {
    throw new AppError(404, "No payment record matches this checkout session.");
  }

  // Idempotent: Stripe retries events, so an already-recorded payment is
  // simply acknowledged again without touching any data.
  if (payment.status === "paid") {
    return { handled: false, message: "Payment already recorded." };
  }

  const expectedAmount = toMinorUnits(payment.amount);
  if (session.amount_total !== expectedAmount) {
    throw new AppError(
      400,
      `Payment amount mismatch: expected ${expectedAmount}, received ${session.amount_total ?? "null"}.`,
    );
  }

  const sessionCurrency = (session.currency ?? "").toUpperCase();
  if (sessionCurrency !== payment.currency) {
    throw new AppError(
      400,
      `Payment currency mismatch: expected ${payment.currency}, received ${sessionCurrency || "unknown"}.`,
    );
  }

  const metadataBookingId = session.metadata?.bookingId;
  if (metadataBookingId && metadataBookingId !== payment.booking.toString()) {
    throw new AppError(400, "Checkout session does not match this payment's booking.");
  }

  const paidAt = new Date();
  const transactionId = paymentIntentId(session);

  // Atomic transition pending/failed → paid: even two identical webhook
  // events arriving at the same time can only apply it once.
  const updated = await Payment.findOneAndUpdate(
    { _id: payment._id, status: { $in: ["pending", "failed"] } },
    {
      $set: transactionId
        ? { status: "paid", paidAt, transactionId }
        : { status: "paid", paidAt },
    },
    { returnDocument: "after" },
  );

  if (!updated) {
    return { handled: false, message: "Payment already recorded." };
  }

  // Only now is the booking allowed to show as paid.
  await Booking.updateOne(
    { _id: payment.booking },
    { $set: { paymentStatus: "paid" } },
  );

  return { handled: true, message: "Payment recorded and booking updated." };
}

/**
 * `checkout.session.expired` — the player closed Stripe without paying.
 * The pending payment becomes "failed"; the booking stays unpaid and the
 * player can start a new checkout at any time.
 */
async function processExpiredSession(
  session: Stripe.Checkout.Session,
): Promise<WebhookResult> {
  const payment = await findPaymentForSession(session);
  if (!payment) {
    return { handled: false, message: "No payment record for this expired session." };
  }
  if (payment.status !== "pending") {
    return { handled: false, message: `Payment is already ${payment.status}.` };
  }

  await Payment.updateOne(
    { _id: payment._id, status: "pending" },
    { $set: { status: "failed" } },
  );

  return { handled: true, message: "Payment marked as failed (checkout expired)." };
}

/** Dispatches a verified Stripe event to the Stage 5 handlers. */
export async function processWebhookEvent(event: Stripe.Event): Promise<WebhookResult> {
  if (event.type === "checkout.session.completed") {
    return processCompletedSession(event.data.object as Stripe.Checkout.Session);
  }
  if (event.type === "checkout.session.expired") {
    return processExpiredSession(event.data.object as Stripe.Checkout.Session);
  }

  // Any other event type is acknowledged so Stripe stops retrying it.
  return { handled: false, message: `Ignored event type "${event.type}".` };
}
