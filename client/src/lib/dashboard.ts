/**
 * Dashboard types and API calls (Stage 6).
 *
 * Mirrors the backend contract: every number in `stats` is counted by
 * MongoDB when the request arrives — the client never computes or caches
 * totals of its own.
 */
import { apiRequest } from "@/lib/api";
import type { AuthUser, UserRole } from "@/lib/auth";
import type { BookingStatus } from "@/lib/bookings";
import type { Payment } from "@/lib/payments";

// ---------------------------------------------------------------------------
// Shared row shapes
// ---------------------------------------------------------------------------

/** Booking payment flag: "paid" only after the Stripe webhook confirms it. */
export type BookingPaymentFlag = "unpaid" | "paid";

/** One booking row of a dashboard "recent" list. */
export interface RecentBooking {
  id: string;
  status: BookingStatus;
  paymentStatus: BookingPaymentFlag;
  totalAmount: number;
  currency: string;
  createdAt: string;
  turfName: string;
  slotDate: string | null;
  slotStartTime: string | null;
  slotEndTime: string | null;
  /** The player who booked — present on owner/admin lists only. */
  playerName: string | null;
}

/** One account row of the admin "recent users" list. */
export interface RecentUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: "active" | "blocked";
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Per-role statistics
// ---------------------------------------------------------------------------

export interface PlayerDashboardStats {
  totalBookings: number;
  pendingBookings: number;
  approvedBookings: number;
  completedBookings: number;
  totalAmountPaid: number;
}

export interface OwnerDashboardStats {
  totalTurfs: number;
  totalBookings: number;
  pendingRequests: number;
  approvedBookings: number;
  completedBookings: number;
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
  totalPayments: number;
  totalRevenue: number;
}

// ---------------------------------------------------------------------------
// Full endpoint payloads
// ---------------------------------------------------------------------------

interface DashboardEnvelope<
  TRole extends UserRole,
  TStats,
  TRecent,
> {
  /** The literal role narrows the union when panels are rendered. */
  role: TRole;
  title: string;
  message: string;
  upcoming: string[];
  user: AuthUser;
  stats: TStats;
  recent: TRecent;
}

export type PlayerDashboardData = DashboardEnvelope<
  "player",
  PlayerDashboardStats,
  { bookings: RecentBooking[] }
>;

export type OwnerDashboardData = DashboardEnvelope<
  "owner",
  OwnerDashboardStats,
  { bookings: RecentBooking[] }
>;

export type AdminDashboardData = DashboardEnvelope<
  "admin",
  AdminDashboardStats,
  {
    users: RecentUser[];
    bookings: RecentBooking[];
    payments: Payment[];
  }
>;

// ---------------------------------------------------------------------------
// API calls
// ---------------------------------------------------------------------------

/** GET /api/dashboard/player — the server re-checks the role on every call. */
export function getPlayerDashboard(
  signal?: AbortSignal,
): Promise<PlayerDashboardData> {
  return apiRequest<PlayerDashboardData>("/api/dashboard/player", { signal });
}

/** GET /api/dashboard/owner — owner statistics for their own turfs. */
export function getOwnerDashboard(
  signal?: AbortSignal,
): Promise<OwnerDashboardData> {
  return apiRequest<OwnerDashboardData>("/api/dashboard/owner", { signal });
}

/** GET /api/dashboard/admin — platform-wide statistics. */
export function getAdminDashboard(
  signal?: AbortSignal,
): Promise<AdminDashboardData> {
  return apiRequest<AdminDashboardData>("/api/dashboard/admin", { signal });
}

// ---------------------------------------------------------------------------
// Chart helpers
// ---------------------------------------------------------------------------

/** One slice/bar of a dashboard chart: label, server-counted value, colour. */
export interface ChartDatum {
  label: string;
  value: number;
  /** Any CSS colour (plain hex, ready for SVG or inline styles). */
  color: string;
}

/** Status counters as fed into the booking chart. */
export interface BookingStatusCounts {
  pending: number;
  approved: number;
  completed: number;
  /** Optional: the dashboards only chart these once they happen. */
  rejected?: number;
  cancelled?: number;
}

/**
 * Booking lifecycle data for the bar chart: the three "live" statuses are
 * always shown, while rejected/cancelled only appear once they happen.
 */
export function bookingStatusChartData(counts: BookingStatusCounts): ChartDatum[] {
  const data: ChartDatum[] = [
    { label: "Pending", value: counts.pending, color: BOOKING_CHART_COLORS.pending },
    { label: "Approved", value: counts.approved, color: BOOKING_CHART_COLORS.approved },
    { label: "Completed", value: counts.completed, color: BOOKING_CHART_COLORS.completed },
  ];

  if ((counts.rejected ?? 0) > 0) {
    data.push({ label: "Rejected", value: counts.rejected ?? 0, color: BOOKING_CHART_COLORS.rejected });
  }
  if ((counts.cancelled ?? 0) > 0) {
    data.push({ label: "Cancelled", value: counts.cancelled ?? 0, color: BOOKING_CHART_COLORS.cancelled });
  }

  return data;
}

// ---------------------------------------------------------------------------
// Chart colours (plain hex so SVG can use them directly)
// ---------------------------------------------------------------------------

/** Semantic colours for the booking lifecycle, in chart order. */
export const BOOKING_CHART_COLORS: Record<BookingStatus, string> = {
  pending: "#fbbf24",
  approved: "#38bdf8",
  rejected: "#f87171",
  cancelled: "#94a3b8",
  completed: "#a78bfa",
};

/** Semantic colours for the account roles. */
export const ROLE_CHART_COLORS: Record<UserRole, string> = {
  player: "#34d399",
  owner: "#38bdf8",
  admin: "#a78bfa",
};
