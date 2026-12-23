import { Types, type QueryFilter } from "mongoose";
import {
  ACTIVE_BOOKING_STATUSES,
  BOOKING_CURRENCY,
  type BookingStatus,
} from "../../constants/booking.js";
import {
  Booking,
  type BookingDocument,
  type IBooking,
} from "../../models/Booking.js";
import { Slot } from "../../models/Slot.js";
import { Turf } from "../../models/Turf.js";
import { AppError } from "../../utils/AppError.js";
import { isPastDateOnly } from "../../utils/bookingTime.js";
import { toPublicBooking, type PublicBooking } from "../../utils/publicBooking.js";
import type { PublicUser } from "../../utils/publicUser.js";
import { runInTransaction } from "../../utils/transaction.js";
import type {
  BookingListQuery,
  ManageBookingListQuery,
} from "./booking.validation.js";

export interface BookingPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface BookingSummary {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
  cancelled: number;
  completed: number;
}

export interface BookingListResult {
  bookings: PublicBooking[];
  pagination: BookingPagination;
  summary: BookingSummary;
}

interface BookingListInput extends Omit<BookingListQuery, "page" | "limit"> {
  page: number;
  limit: number;
  status: BookingStatus | "all";
}

interface ManageBookingListInput
  extends Omit<ManageBookingListQuery, "page" | "limit"> {
  page: number;
  limit: number;
  status: BookingStatus | "all";
}

/** Shared populate definitions used by every booking query. */
const POPULATE_USER = { path: "user", select: "name email" } as const;
const POPULATE_TURF = {
  path: "turf",
  select: "name address images owner",
  populate: { path: "owner", select: "name" },
} as const;
const POPULATE_SLOT = { path: "slot" } as const;

/** Loads one fully populated booking or throws 404. */
async function loadPopulatedBooking(id: string): Promise<PublicBooking> {
  const booking = await Booking.findById(id)
    .populate(POPULATE_USER)
    .populate(POPULATE_TURF)
    .populate(POPULATE_SLOT);
  if (!booking) throw new AppError(404, "Booking not found.");
  return toPublicBooking(booking);
}

/** Raw booking plus enough turf data to check ownership and contact details. */
async function loadBookingForAccess(id: string): Promise<{
  booking: BookingDocument;
  turfOwnerId: string;
  playerId: string;
}> {
  const booking = await Booking.findById(id).populate("turf", "owner");
  if (!booking) throw new AppError(404, "Booking not found.");

  const turf = booking.turf as unknown as {
    _id: Types.ObjectId;
    owner: Types.ObjectId;
  } | null;

  return {
    booking: booking as unknown as BookingDocument,
    turfOwnerId: turf?.owner?.toString() ?? "",
    playerId: booking.user.toString(),
  };
}

/** Only owners and admins can use management endpoints (defence in depth). */
function assertCanManageBookings(user: PublicUser): void {
  if (user.role !== "owner" && user.role !== "admin") {
    throw new AppError(403, "You do not have permission to manage bookings.");
  }
}

/** Admins manage every booking; owners only bookings for their own turfs. */
function assertOwnerCanManageBooking(
  booking: { turfOwnerId: string },
  user: PublicUser,
): void {
  if (user.role === "admin") return;
  if (user.role === "owner" && booking.turfOwnerId === user.id) return;

  throw new AppError(
    403,
    "You do not have permission to manage this booking.",
  );
}

/** Counts bookings per status for the overview cards. */
async function getBookingSummary(
  filter: QueryFilter<IBooking>,
): Promise<BookingSummary> {
  const summary: BookingSummary = {
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    cancelled: 0,
    completed: 0,
  };

  const rows = await Booking.aggregate<{ _id: BookingStatus; count: number }>([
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

function buildPagination(
  page: number,
  limit: number,
  total: number,
): BookingPagination {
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

// ---------------------------------------------------------------------------
// Player endpoints
// ---------------------------------------------------------------------------

/**
 * POST /api/bookings — books an available slot for the logged-in player.
 *
 * The slot is reserved with one atomic conditional update
 * (`status: "available"` -> `"booked"`), so two simultaneous requests for
 * the same slot can never both succeed. The price always comes from the slot
 * read on the server, never from the request body.
 */
export async function createBooking(
  slotId: string,
  user: PublicUser,
): Promise<PublicBooking> {
  if (user.role !== "player") {
    throw new AppError(403, "Only player accounts can book slots.");
  }

  const slot = await Slot.findById(slotId);
  if (!slot) throw new AppError(404, "Slot not found.");

  const turf = await Turf.findById(slot.turf);
  if (!turf) throw new AppError(404, "Slot not found.");
  if (!turf.isActive) {
    throw new AppError(409, "This turf is not currently accepting bookings.");
  }

  if (isPastDateOnly(slot.date)) {
    throw new AppError(400, "Bookings cannot be made for past dates.");
  }

  if (slot.status !== "available") {
    throw new AppError(
      409,
      "This slot is no longer available. Please pick another slot.",
    );
  }

  // Expected slot values make the conditional write fail if the owner edits
  // or deletes the slot between our read and the reservation.
  const bookingId = await runInTransaction(async (session) => {
    const reserved = await Slot.findOneAndUpdate(
      {
        _id: slot._id,
        turf: turf._id,
        date: slot.date,
        startTime: slot.startTime,
        endTime: slot.endTime,
        price: slot.price,
        status: "available",
      },
      { $set: { status: "booked" } },
      session ? { returnDocument: "after", session } : { returnDocument: "after" },
    );

    if (!reserved) {
      throw new AppError(
        409,
        "This slot is no longer available. Please pick another slot.",
      );
    }

    const bookingData = {
      user: new Types.ObjectId(user.id),
      turf: turf._id,
      slot: slot._id,
      status: "pending" as const,
      // The server calculates the amount from the slot it just reserved.
      totalAmount: reserved.price,
      currency: BOOKING_CURRENCY,
    };

    try {
      const [created] = session
        ? await Booking.create([bookingData], { session })
        : await Booking.create([bookingData]);
      return created._id.toString();
    } catch (error) {
      if (!session) {
        // Standalone MongoDB has no multi-document transactions, so undo the
        // slot reservation ourselves if the booking could not be saved.
        await Slot.updateOne(
          { _id: slot._id, status: "booked" },
          { $set: { status: "available" } },
        );
      }
      throw error;
    }
  });

  return loadPopulatedBooking(bookingId);
}

/** GET /api/bookings — the logged-in player's own bookings. */
export async function listMyBookings(
  query: BookingListInput,
  user: PublicUser,
): Promise<BookingListResult> {
  const scopeFilter: QueryFilter<IBooking> = {
    user: new Types.ObjectId(user.id),
  };

  const listFilter: QueryFilter<IBooking> = { ...scopeFilter };
  if (query.status !== "all") listFilter.status = query.status;

  const skip = (query.page - 1) * query.limit;

  const [bookings, total, summary] = await Promise.all([
    Booking.find(listFilter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(query.limit)
      .populate(POPULATE_USER)
      .populate(POPULATE_TURF)
      .populate(POPULATE_SLOT),
    Booking.countDocuments(listFilter),
    getBookingSummary(scopeFilter),
  ]);

  return {
    bookings: bookings.map(toPublicBooking),
    pagination: buildPagination(query.page, query.limit, total),
    summary,
  };
}

/** GET /api/bookings/:id — one booking for its player (or an admin). */
export async function getMyBooking(
  bookingId: string,
  user: PublicUser,
): Promise<PublicBooking> {
  const access = await loadBookingForAccess(bookingId);

  if (user.role !== "admin" && access.playerId !== user.id) {
    throw new AppError(403, "You do not have permission to view this booking.");
  }

  return loadPopulatedBooking(bookingId);
}

/**
 * PATCH /api/bookings/:id/cancel — a player cancels their own pending or
 * approved booking before the slot day. Admins may cancel any booking.
 * The slot is released so another player can book it.
 */
export async function cancelBooking(
  bookingId: string,
  user: PublicUser,
): Promise<PublicBooking> {
  const access = await loadBookingForAccess(bookingId);

  if (user.role !== "admin" && access.playerId !== user.id) {
    throw new AppError(403, "You can only cancel your own bookings.");
  }

  if (
    access.booking.status !== "pending" &&
    access.booking.status !== "approved"
  ) {
    throw new AppError(
      409,
      "This booking can no longer be cancelled.",
    );
  }

  const slot = await Slot.findById(access.booking.slot);
  if (!slot || isPastDateOnly(slot.date)) {
    throw new AppError(
      409,
      "Past bookings cannot be cancelled. Please contact the turf owner.",
    );
  }

  await runInTransaction(async (session) => {
    const updated = await Booking.findOneAndUpdate(
      { _id: access.booking._id, status: { $in: ACTIVE_BOOKING_STATUSES } },
      { $set: { status: "cancelled", cancelledAt: new Date() } },
      session ? { returnDocument: "after", session } : { returnDocument: "after" },
    );

    if (!updated) {
      throw new AppError(409, "This booking can no longer be cancelled.");
    }

    await Slot.updateOne(
      { _id: updated.slot },
      { $set: { status: "available" } },
      session ? { session } : {},
    );
  });

  return loadPopulatedBooking(bookingId);
}

// ---------------------------------------------------------------------------
// Owner / admin management
// ---------------------------------------------------------------------------

/**
 * GET /api/bookings/manage — owners see bookings for their own turfs, admins
 * see every booking. Filter by status and (optionally) one turf.
 */
export async function listManagedBookings(
  query: ManageBookingListInput,
  user: PublicUser,
): Promise<BookingListResult> {
  assertCanManageBookings(user);

  const scopeFilter: QueryFilter<IBooking> = {};

  if (query.turfId) {
    const turf = await Turf.findById(query.turfId);
    if (!turf) throw new AppError(404, "Turf not found.");

    if (user.role === "owner" && turf.owner.toString() !== user.id) {
      throw new AppError(
        403,
        "You do not have permission to view bookings for this turf.",
      );
    }
    scopeFilter.turf = turf._id;
  } else if (user.role === "owner") {
    const ownedTurfIds = await Turf.find({ owner: user.id }).distinct("_id");
    scopeFilter.turf = { $in: ownedTurfIds };
  }

  const listFilter: QueryFilter<IBooking> = { ...scopeFilter };
  if (query.status !== "all") listFilter.status = query.status;

  const skip = (query.page - 1) * query.limit;

  const [bookings, total, summary] = await Promise.all([
    Booking.find(listFilter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(query.limit)
      .populate(POPULATE_USER)
      .populate(POPULATE_TURF)
      .populate(POPULATE_SLOT),
    Booking.countDocuments(listFilter),
    getBookingSummary(scopeFilter),
  ]);

  return {
    bookings: bookings.map(toPublicBooking),
    pagination: buildPagination(query.page, query.limit, total),
    summary,
  };
}

/** GET /api/bookings/manage/:id — one booking for its turf owner or an admin. */
export async function getManagedBooking(
  bookingId: string,
  user: PublicUser,
): Promise<PublicBooking> {
  assertCanManageBookings(user);

  const access = await loadBookingForAccess(bookingId);
  assertOwnerCanManageBooking(access, user);

  return loadPopulatedBooking(bookingId);
}

/** PATCH /api/bookings/:id/approve — pending -> approved. */
export async function approveBooking(
  bookingId: string,
  user: PublicUser,
): Promise<PublicBooking> {
  assertCanManageBookings(user);

  const access = await loadBookingForAccess(bookingId);
  assertOwnerCanManageBooking(access, user);

  const updated = await Booking.findOneAndUpdate(
    { _id: access.booking._id, status: "pending" },
    { $set: { status: "approved" } },
    { returnDocument: "after" },
  );

  if (!updated) {
    throw new AppError(409, "Only pending bookings can be approved.");
  }

  return loadPopulatedBooking(bookingId);
}

/** PATCH /api/bookings/:id/reject — pending -> rejected and release the slot. */
export async function rejectBooking(
  bookingId: string,
  user: PublicUser,
): Promise<PublicBooking> {
  assertCanManageBookings(user);

  const access = await loadBookingForAccess(bookingId);
  assertOwnerCanManageBooking(access, user);

  await runInTransaction(async (session) => {
    const updated = await Booking.findOneAndUpdate(
      { _id: access.booking._id, status: "pending" },
      { $set: { status: "rejected" } },
      session ? { returnDocument: "after", session } : { returnDocument: "after" },
    );

    if (!updated) {
      throw new AppError(409, "Only pending bookings can be rejected.");
    }

    await Slot.updateOne(
      { _id: updated.slot },
      { $set: { status: "available" } },
      session ? { session } : {},
    );
  });

  return loadPopulatedBooking(bookingId);
}

/** PATCH /api/bookings/:id/complete — approved -> completed. */
export async function completeBooking(
  bookingId: string,
  user: PublicUser,
): Promise<PublicBooking> {
  assertCanManageBookings(user);

  const access = await loadBookingForAccess(bookingId);
  assertOwnerCanManageBooking(access, user);

  const updated = await Booking.findOneAndUpdate(
    { _id: access.booking._id, status: "approved" },
    { $set: { status: "completed" } },
    { returnDocument: "after" },
  );

  if (!updated) {
    throw new AppError(409, "Only approved bookings can be marked as completed.");
  }

  return loadPopulatedBooking(bookingId);
}
