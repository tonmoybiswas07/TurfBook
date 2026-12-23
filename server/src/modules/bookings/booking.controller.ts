import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError.js";
import {
  approveBooking,
  cancelBooking,
  completeBooking,
  createBooking,
  getManagedBooking,
  getMyBooking,
  listManagedBookings,
  listMyBookings,
  rejectBooking,
} from "./booking.service.js";
import type {
  BookingListQuery,
  CreateBookingInput,
  ManageBookingListQuery,
} from "./booking.validation.js";

interface BookingIdParams {
  id: string;
}

/** The logged-in user attached by `verifyToken`. */
function requireUser(req: Request) {
  if (!req.user) {
    throw new AppError(401, "You are not logged in. Please log in to continue.");
  }
  return req.user;
}

/** POST /api/bookings — book an available slot (player only). */
export async function createBookingHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const user = requireUser(req);
  const input = req.body as CreateBookingInput;
  const booking = await createBooking(input.slotId, user);

  res.status(201).json({
    success: true,
    message: "Booking created successfully",
    data: { booking },
  });
}

/** GET /api/bookings — the logged-in player's own bookings. */
export async function listMyBookingsHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const user = requireUser(req);
  const query = res.locals.query as BookingListQuery;
  const result = await listMyBookings(query, user);

  res.status(200).json({
    success: true,
    message: "Bookings fetched successfully",
    data: result,
  });
}

/** GET /api/bookings/:id — one booking for its player (or an admin). */
export async function getMyBookingHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const user = requireUser(req);
  const { id } = req.params as unknown as BookingIdParams;
  const booking = await getMyBooking(id, user);

  res.status(200).json({
    success: true,
    message: "Booking fetched successfully",
    data: { booking },
  });
}

/** PATCH /api/bookings/:id/cancel — cancel an eligible booking. */
export async function cancelBookingHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const user = requireUser(req);
  const { id } = req.params as unknown as BookingIdParams;
  const booking = await cancelBooking(id, user);

  res.status(200).json({
    success: true,
    message: "Booking cancelled successfully",
    data: { booking },
  });
}

/** GET /api/bookings/manage — bookings for own turfs (owner) or all (admin). */
export async function listManagedBookingsHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const user = requireUser(req);
  const query = res.locals.query as ManageBookingListQuery;
  const result = await listManagedBookings(query, user);

  res.status(200).json({
    success: true,
    message: "Bookings fetched successfully",
    data: result,
  });
}

/** GET /api/bookings/manage/:id — one booking for its turf owner or an admin. */
export async function getManagedBookingHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const user = requireUser(req);
  const { id } = req.params as unknown as BookingIdParams;
  const booking = await getManagedBooking(id, user);

  res.status(200).json({
    success: true,
    message: "Booking fetched successfully",
    data: { booking },
  });
}

/** PATCH /api/bookings/:id/approve — pending -> approved. */
export async function approveBookingHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const user = requireUser(req);
  const { id } = req.params as unknown as BookingIdParams;
  const booking = await approveBooking(id, user);

  res.status(200).json({
    success: true,
    message: "Booking approved successfully",
    data: { booking },
  });
}

/** PATCH /api/bookings/:id/reject — pending -> rejected and release the slot. */
export async function rejectBookingHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const user = requireUser(req);
  const { id } = req.params as unknown as BookingIdParams;
  const booking = await rejectBooking(id, user);

  res.status(200).json({
    success: true,
    message: "Booking rejected successfully",
    data: { booking },
  });
}

/** PATCH /api/bookings/:id/complete — approved -> completed. */
export async function completeBookingHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const user = requireUser(req);
  const { id } = req.params as unknown as BookingIdParams;
  const booking = await completeBooking(id, user);

  res.status(200).json({
    success: true,
    message: "Booking marked as completed",
    data: { booking },
  });
}
