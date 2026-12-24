import { Router, type RequestHandler } from "express";
import { authorizeRoles } from "../../middleware/authorizeRoles.js";
import { checkBlocked } from "../../middleware/checkBlocked.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import { verifyToken } from "../../middleware/verifyToken.js";
import {
  createCheckoutHandler,
  getBookingPaymentHandler,
  getPaymentHandler,
  listAllPaymentsHandler,
  listMyPaymentsHandler,
  stripeWebhookHandler,
} from "./payment.controller.js";
import {
  bookingPaymentParamsSchema,
  createCheckoutSchema,
  paymentIdParamsSchema,
  paymentListQuerySchema,
} from "./payment.validation.js";

export const paymentRouter = Router();

/** A valid session and an active account are required everywhere. */
const authenticated: RequestHandler[] = [verifyToken, checkBlocked];

// ---------------------------------------------------------------------------
// Player payments (static routes are registered before "/:id")
// ---------------------------------------------------------------------------

// POST /api/payments/checkout — start Stripe Checkout for an own booking.
paymentRouter.post(
  "/checkout",
  ...authenticated,
  authorizeRoles("player"),
  validateRequest({ body: createCheckoutSchema }),
  createCheckoutHandler,
);

// GET /api/payments — the signed-in user's own payment history.
paymentRouter.get(
  "/",
  ...authenticated,
  validateRequest({ query: paymentListQuerySchema }),
  listMyPaymentsHandler,
);

// GET /api/payments/manage — every payment record (admin only).
paymentRouter.get(
  "/manage",
  ...authenticated,
  authorizeRoles("admin"),
  validateRequest({ query: paymentListQuerySchema }),
  listAllPaymentsHandler,
);

// GET /api/payments/booking/:bookingId — latest attempt for one booking.
paymentRouter.get(
  "/booking/:bookingId",
  ...authenticated,
  validateRequest({ params: bookingPaymentParamsSchema }),
  getBookingPaymentHandler,
);

// GET /api/payments/:id — one payment (its owner or an admin).
paymentRouter.get(
  "/:id",
  ...authenticated,
  validateRequest({ params: paymentIdParamsSchema }),
  getPaymentHandler,
);

/**
 * Stripe webhook router — deliberately SEPARATE from `paymentRouter`.
 *
 * Stripe calls it server-to-server: there is no browser session and no CSRF
 * cookie, and the signature must be verified against the raw request body.
 * It is therefore mounted in `app.ts` before `express.json()` and the CSRF
 * middleware. Route registration here would be blocked by CSRF.
 */
export const stripeWebhookRouter = Router();

stripeWebhookRouter.post("/", stripeWebhookHandler);
