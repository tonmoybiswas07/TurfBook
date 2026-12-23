import { Router, type RequestHandler } from "express";
import { authorizeRoles } from "../../middleware/authorizeRoles.js";
import { checkBlocked } from "../../middleware/checkBlocked.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import { verifyToken } from "../../middleware/verifyToken.js";
import {
  approveBookingHandler,
  cancelBookingHandler,
  completeBookingHandler,
  createBookingHandler,
  getManagedBookingHandler,
  getMyBookingHandler,
  listManagedBookingsHandler,
  listMyBookingsHandler,
  rejectBookingHandler,
} from "./booking.controller.js";
import {
  bookingIdParamsSchema,
  bookingListQuerySchema,
  createBookingSchema,
  manageBookingListQuerySchema,
} from "./booking.validation.js";

export const bookingRouter = Router();

/** A valid session and an active account are required everywhere. */
const authenticated: RequestHandler[] = [verifyToken, checkBlocked];

/** Booking a slot is a player action. */
const playerOnly: RequestHandler[] = [
  ...authenticated,
  authorizeRoles("player"),
];

/** Approving, rejecting and completing are owner/admin actions. */
const managerOnly: RequestHandler[] = [
  ...authenticated,
  authorizeRoles("owner", "admin"),
];

// ---------------------------------------------------------------------------
// Player bookings
// ---------------------------------------------------------------------------

bookingRouter.post(
  "/",
  ...playerOnly,
  validateRequest({ body: createBookingSchema }),
  createBookingHandler,
);

bookingRouter.get(
  "/",
  ...authenticated,
  validateRequest({ query: bookingListQuerySchema }),
  listMyBookingsHandler,
);

// PATCH /api/bookings/:id/cancel — the booking's player or an admin.
bookingRouter.patch(
  "/:id/cancel",
  ...authenticated,
  validateRequest({ params: bookingIdParamsSchema }),
  cancelBookingHandler,
);

// ---------------------------------------------------------------------------
// Owner / admin management (static routes first, before "/:id")
// ---------------------------------------------------------------------------

bookingRouter.get(
  "/manage",
  ...managerOnly,
  validateRequest({ query: manageBookingListQuerySchema }),
  listManagedBookingsHandler,
);

bookingRouter.get(
  "/manage/:id",
  ...managerOnly,
  validateRequest({ params: bookingIdParamsSchema }),
  getManagedBookingHandler,
);

bookingRouter.patch(
  "/:id/approve",
  ...managerOnly,
  validateRequest({ params: bookingIdParamsSchema }),
  approveBookingHandler,
);

bookingRouter.patch(
  "/:id/reject",
  ...managerOnly,
  validateRequest({ params: bookingIdParamsSchema }),
  rejectBookingHandler,
);

bookingRouter.patch(
  "/:id/complete",
  ...managerOnly,
  validateRequest({ params: bookingIdParamsSchema }),
  completeBookingHandler,
);

// ---------------------------------------------------------------------------
// Single booking (player's own booking, or any booking for an admin)
// ---------------------------------------------------------------------------

bookingRouter.get(
  "/:id",
  ...authenticated,
  validateRequest({ params: bookingIdParamsSchema }),
  getMyBookingHandler,
);
