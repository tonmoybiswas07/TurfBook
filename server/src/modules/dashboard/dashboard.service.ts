import { Types, type QueryFilter } from "mongoose";
import type { UserRole, UserStatus } from "../../constants/user.js";
import type {
  BookingPaymentStatus,
  BookingStatus,
} from "../../constants/booking.js";
import { Booking, type IBooking } from "../../models/Booking.js";
import { Payment, type IPayment } from "../../models/Payment.js";
import { Turf } from "../../models/Turf.js";
import { User } from "../../models/User.js";
import type { PublicPayment } from "../../utils/publicPayment.js";
import type { PublicUser } from "../../utils/publicUser.js";
import { getRecentPayments } from "../payments/payment.service.js";

// ---------------------------------------------------------------------------
// Shared shapes (Stage 6)
// ---------------------------------------------------------------------------

/** Booking counters per lifecycle status, computed by MongoDB aggregations. */
export interface BookingStatusCounts {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
  cancelled: number;
  completed: number;
}

/** One row of the "recent bookings" lists shown on every dashboard. */
export interface RecentBooking {
  id: string;
  status: BookingStatus;
  paymentStatus: BookingPaymentStatus;
  totalAmount: number;
  currency: string;
  createdAt: Date;
  turfName: string;
  slotDate: Date | null;
  slotStartTime: string | null;
  slotEndTime: string | null;
  /** The player who booked — filled in for owners and admins only. */
  playerName: string | null;
}

/** A user row for the admin "recent activity" list (never any secrets). */
export interface RecentUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  createdAt: Date;
}

export interface PlayerDashboardStats {
  totalBookings: number;
  pendingBookings: number;
  approvedBookings: number;
  completedBookings: number;
  /** Sum of the player's payments that Stripe confirmed as paid. */
  totalAmountPaid: number;
}

export interface OwnerDashboardStats {
  totalTurfs: number;
  totalBookings: number;
  pendingRequests: number;
  approvedBookings: number;
  completedBookings: number;
  /** Sum of confirmed payments for bookings on this owner's turfs. */
  totalEarnings: number;
}

export interface AdminDashboardStats {
  totalUsers: number;
  totalPlayers: number;
  totalOwners: number;
  totalTurfs: number;
  totalBookings: number;
  pendingBookings: number;
  approvedBookings: number;
  completedBookings: number;
  /** Payments Stripe confirmed as paid (pending/failed/refunded excluded). */
  totalPayments: number;
  /** Sum of those confirmed payments — the platform revenue. */
  totalRevenue: number;
}

export interface PlayerDashboardData {
  stats: PlayerDashboardStats;
  recent: { bookings: RecentBooking[] };
}

export interface OwnerDashboardData {
  stats: OwnerDashboardStats;
  recent: { bookings: RecentBooking[] };
}

export interface AdminDashboardData {
  stats: AdminDashboardStats;
  recent: {
    users: RecentUser[];
    bookings: RecentBooking[];
    payments: PublicPayment[];
  };
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

/** How many rows each "recent" list shows. */
const RECENT_LIMIT = 5;

interface PopulatedBookingRow {
  _id: Types.ObjectId;
  status: BookingStatus;
  paymentStatus: BookingPaymentStatus;
  totalAmount: number;
  currency: string;
  createdAt: Date;
  user: unknown;
  turf: unknown;
  slot: unknown;
}

interface PopulatedSlot {
  date: Date;
  startTime: string;
  endTime: string;
}

/** Reads `name` off a populated reference (or returns null for an id). */
function populatedName(value: unknown): string | null {
  if (
    typeof value === "object" &&
    value !== null &&
    "name" in value &&
    typeof (value as { name: unknown }).name === "string"
  ) {
    return (value as { name: string }).name;
  }
  return null;
}

/** Reads the slot window off a populated slot reference. */
function populatedSlot(value: unknown): PopulatedSlot | null {
  if (
    typeof value === "object" &&
    value !== null &&
    "date" in value &&
    "startTime" in value &&
    "endTime" in value &&
    (value as PopulatedSlot).date instanceof Date
  ) {
    return value as PopulatedSlot;
  }
  return null;
}

function toRecentBooking(row: PopulatedBookingRow, withPlayer: boolean): RecentBooking {
  const slot = populatedSlot(row.slot);

  return {
    id: row._id.toString(),
    status: row.status,
    paymentStatus: row.paymentStatus,
    totalAmount: row.totalAmount,
    currency: row.currency,
    createdAt: row.createdAt,
    turfName: populatedName(row.turf) ?? "Turf booking",
    slotDate: slot?.date ?? null,
    slotStartTime: slot?.startTime ?? null,
    slotEndTime: slot?.endTime ?? null,
    playerName: withPlayer ? populatedName(row.user) : null,
  };
}

/** Counts bookings per status for any MongoDB filter. */
async function getBookingStatusCounts(
  match: QueryFilter<IBooking>,
): Promise<BookingStatusCounts> {
  const counts: BookingStatusCounts = {
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    cancelled: 0,
    completed: 0,
  };

  const rows = await Booking.aggregate<{ _id: BookingStatus; count: number }>([
    { $match: match },
    { $group: { _id: "$status", count: { $sum: 1 } } },
  ]);

  for (const row of rows) {
    if (row._id in counts) {
      counts[row._id] = row.count;
      counts.total += row.count;
    }
  }

  return counts;
}

/**
 * Adds up confirmed money: only `status: "paid"` payments are ever counted,
 * so pending checkouts, expired sessions and refunds never reach a total.
 */
async function getPaidPaymentTotals(
  match: QueryFilter<IPayment>,
): Promise<{ count: number; total: number }> {
  const filter: QueryFilter<IPayment> = { ...match, status: "paid" };

  const rows = await Payment.aggregate<{
    _id: null;
    count: number;
    total: number;
  }>([
    { $match: filter },
    { $group: { _id: null, count: { $sum: 1 }, total: { $sum: "$amount" } } },
  ]);

  const row = rows[0];
  return { count: row?.count ?? 0, total: row?.total ?? 0 };
}

/** Newest-first booking rows for the dashboard "recent" lists. */
async function findRecentBookings(
  match: QueryFilter<IBooking>,
  withPlayer: boolean,
): Promise<RecentBooking[]> {
  const rows = await Booking.find(match)
    .sort({ createdAt: -1, _id: -1 })
    .limit(RECENT_LIMIT)
    .populate({ path: "user", select: "name" })
    .populate({ path: "turf", select: "name" })
    .populate({ path: "slot", select: "date startTime endTime" })
    .lean();

  return (rows as unknown as PopulatedBookingRow[]).map((row) =>
    toRecentBooking(row, withPlayer),
  );
}

// ---------------------------------------------------------------------------
// Player dashboard
// ---------------------------------------------------------------------------

export async function getPlayerDashboard(
  user: PublicUser,
): Promise<PlayerDashboardData> {
  const userId = new Types.ObjectId(user.id);

  const [counts, paid, bookings] = await Promise.all([
    getBookingStatusCounts({ user: userId }),
    getPaidPaymentTotals({ user: userId }),
    findRecentBookings({ user: userId }, false),
  ]);

  return {
    stats: {
      totalBookings: counts.total,
      pendingBookings: counts.pending,
      approvedBookings: counts.approved,
      completedBookings: counts.completed,
      totalAmountPaid: paid.total,
    },
    recent: { bookings },
  };
}

// ---------------------------------------------------------------------------
// Owner dashboard
// ---------------------------------------------------------------------------

export async function getOwnerDashboard(
  user: PublicUser,
): Promise<OwnerDashboardData> {
  const ownerId = new Types.ObjectId(user.id);

  const turfIds = (await Turf.find({ owner: ownerId }).select("_id").lean()).map(
    (turf) => turf._id,
  );
  const bookingMatch: QueryFilter<IBooking> = { turf: { $in: turfIds } };

  const [totalTurfs, counts, bookingRows, bookings] = await Promise.all([
    Turf.countDocuments({ owner: ownerId }),
    getBookingStatusCounts(bookingMatch),
    Booking.find(bookingMatch).select("_id").lean(),
    findRecentBookings(bookingMatch, true),
  ]);

  // Earnings come from confirmed payments for bookings on this owner's turfs.
  const bookingIds = bookingRows.map((row) => row._id);
  const earnings = await getPaidPaymentTotals({
    booking: { $in: bookingIds },
  });

  return {
    stats: {
      totalTurfs,
      totalBookings: counts.total,
      pendingRequests: counts.pending,
      approvedBookings: counts.approved,
      completedBookings: counts.completed,
      totalEarnings: earnings.total,
    },
    recent: { bookings },
  };
}

// ---------------------------------------------------------------------------
// Admin dashboard
// ---------------------------------------------------------------------------

export async function getAdminDashboard(
  _user: PublicUser,
): Promise<AdminDashboardData> {
  const [roleRows, totalTurfs, counts, paid, userRows, bookings, payments] =
    await Promise.all([
      User.aggregate<{ _id: UserRole; count: number }>([
        { $group: { _id: "$role", count: { $sum: 1 } } },
      ]),
      Turf.countDocuments({}),
      getBookingStatusCounts({}),
      getPaidPaymentTotals({}),
      User.find({})
        .sort({ createdAt: -1, _id: -1 })
        .limit(RECENT_LIMIT)
        .lean(),
      findRecentBookings({}, true),
      getRecentPayments(RECENT_LIMIT),
    ]);

  const countOf = (role: UserRole): number =>
    roleRows.find((row) => row._id === role)?.count ?? 0;
  const totalUsers = roleRows.reduce((sum, row) => sum + row.count, 0);

  return {
    stats: {
      totalUsers,
      totalPlayers: countOf("player"),
      totalOwners: countOf("owner"),
      totalTurfs,
      totalBookings: counts.total,
      pendingBookings: counts.pending,
      approvedBookings: counts.approved,
      completedBookings: counts.completed,
      totalPayments: paid.count,
      totalRevenue: paid.total,
    },
    recent: {
      users: userRows.map((row) => ({
        id: row._id.toString(),
        name: row.name,
        email: row.email,
        role: row.role,
        status: row.status,
        createdAt: row.createdAt,
      })),
      bookings,
      payments,
    },
  };
}
