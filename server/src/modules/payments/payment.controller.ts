import type Stripe from "stripe";
import type { Request, Response } from "express";
import { env } from "../../config/env.js";
import { getStripe } from "../../config/stripe.js";
import { AppError } from "../../utils/AppError.js";
import {
  createCheckoutSession,
  getBookingPayment,
  getPayment,
  listAllPayments,
  listMyPayments,
  processWebhookEvent,
} from "./payment.service.js";
import type {
  CreateCheckoutInput,
  PaymentListQuery,
} from "./payment.validation.js";

interface PaymentIdParams {
  id: string;
}

interface BookingIdParams {
  bookingId: string;
}

/** The logged-in user attached by `verifyToken`. */
function requireUser(req: Request) {
  if (!req.user) {
    throw new AppError(401, "You are not logged in. Please log in to continue.");
  }
  return req.user;
}

/** POST /api/payments/checkout — create a Stripe Checkout session. */
export async function createCheckoutHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const user = requireUser(req);
  const input = req.body as CreateCheckoutInput;
  const result = await createCheckoutSession(input.bookingId, user);

  res.status(201).json({
    success: true,
    message: "Checkout session created",
    data: result,
  });
}

/** GET /api/payments — the signed-in user's own payment history. */
export async function listMyPaymentsHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const user = requireUser(req);
  const query = res.locals.query as PaymentListQuery;
  const result = await listMyPayments(query, user);

  res.status(200).json({
    success: true,
    message: "Payments fetched successfully",
    data: result,
  });
}

/** GET /api/payments/manage — every payment record (admin only). */
export async function listAllPaymentsHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const query = res.locals.query as PaymentListQuery;
  const result = await listAllPayments(query);

  res.status(200).json({
    success: true,
    message: "Payments fetched successfully",
    data: result,
  });
}

/** GET /api/payments/:id — one payment (its owner or an admin). */
export async function getPaymentHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const user = requireUser(req);
  const { id } = req.params as unknown as PaymentIdParams;
  const payment = await getPayment(id, user);

  res.status(200).json({
    success: true,
    message: "Payment fetched successfully",
    data: { payment },
  });
}

/** GET /api/payments/booking/:bookingId — latest attempt for a booking. */
export async function getBookingPaymentHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const user = requireUser(req);
  const { bookingId } = req.params as unknown as BookingIdParams;
  const payment = await getBookingPayment(bookingId, user);

  res.status(200).json({
    success: true,
    message: "Payment fetched successfully",
    data: { payment },
  });
}

/**
 * POST /api/payments/webhook — Stripe calls this endpoint directly.
 *
 * Mounted in app.ts BEFORE express.json() and the CSRF middleware, so
 * `req.body` is still the raw Buffer that Stripe signed. The signature is
 * verified with the webhook secret; an invalid signature or a failed amount /
 * currency check returns 4xx and changes nothing. Only a verified
 * `checkout.session.completed` event marks a payment (and its booking) paid —
 * the browser success redirect is never trusted.
 */
export async function stripeWebhookHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const payload: unknown = req.body;
  const signature = req.get("stripe-signature");

  if (!Buffer.isBuffer(payload)) {
    throw new AppError(400, "Webhook payload must be sent as application/json.");
  }
  if (!signature) {
    throw new AppError(400, "Missing Stripe-Signature header.");
  }
  if (!env.STRIPE_WEBHOOK_SECRET) {
    throw new AppError(
      503,
      "Stripe webhooks are not configured on the server. Add STRIPE_WEBHOOK_SECRET to server/.env.",
    );
  }

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(
      payload,
      signature,
      env.STRIPE_WEBHOOK_SECRET,
    );
  } catch {
    // Deliberately generic: this endpoint is public and must not leak why
    // the signature check failed.
    throw new AppError(400, "Invalid webhook signature.");
  }

  const result = await processWebhookEvent(event);

  res.status(200).json({
    success: true,
    message: "Webhook processed",
    data: result,
  });
}
