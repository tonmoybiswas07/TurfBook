/**
 * Payment domain types, status helpers and API calls.
 *
 * Mirrors the backend Stage 5 contract:
 *   - a player starts a Stripe Checkout session for one of their bookings;
 *   - the amount always comes from the booking record (clients never send it);
 *   - only the webhook (server-to-server, signature verified) marks a payment
 *     as paid, so the browser redirect after checkout is never trusted;
 *   - players read their own history, admins read everything.
 */
import { apiRequest } from "@/lib/api";
import { TURF_ID_PATTERN, type TurfPagination } from "@/lib/turfs";
import type { StatusMeta } from "@/lib/bookings";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const PAYMENT_STATUSES = ["pending", "paid", "failed", "refunded"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_STATUS_FILTERS = ["all", ...PAYMENT_STATUSES] as const;
export type PaymentStatusFilter = (typeof PAYMENT_STATUS_FILTERS)[number];

/** Booking payment flag as exposed by the booking API. */
export type BookingPaymentStatus = "unpaid" | "paid";

export const DEFAULT_PAYMENT_PAGE_SIZE = 10;
export const PAYMENT_ID_PATTERN = TURF_ID_PATTERN;

export function isValidPaymentId(value: string | null | undefined): value is string {
  return typeof value === "string" && PAYMENT_ID_PATTERN.test(value);
}

export function isPaymentStatus(value: unknown): value is PaymentStatus {
  return (
    typeof value === "string" &&
    (PAYMENT_STATUSES as readonly string[]).includes(value)
  );
}

export function isPaymentStatusFilter(
  value: unknown,
): value is PaymentStatusFilter {
  return (
    typeof value === "string" &&
    (PAYMENT_STATUS_FILTERS as readonly string[]).includes(value)
  );
}

// ---------------------------------------------------------------------------
// Status presentation
// ---------------------------------------------------------------------------

export const PAYMENT_STATUS_META: Record<PaymentStatus, StatusMeta> = {
  pending: {
    label: "Pending",
    description: "Checkout started — waiting for the payment to be confirmed.",
    className: "border-amber-400/35 bg-amber-400/10 text-amber-200",
    dotClassName: "bg-amber-400",
  },
  paid: {
    label: "Paid",
    description: "Payment confirmed by Stripe and recorded for this booking.",
    className: "border-pitch-400/35 bg-pitch-400/10 text-pitch-200",
    dotClassName: "bg-pitch-400",
  },
  failed: {
    label: "Failed",
    description: "The checkout expired or was not completed. You can try again.",
    className: "border-red-400/35 bg-red-400/10 text-red-200",
    dotClassName: "bg-red-400",
  },
  refunded: {
    label: "Refunded",
    description: "This payment was returned to the player.",
    className: "border-violet-400/35 bg-violet-400/10 text-violet-200",
    dotClassName: "bg-violet-400",
  },
};

export function paymentStatusLabel(status: PaymentStatus): string {
  return PAYMENT_STATUS_META[status]?.label ?? status;
}

// ---------------------------------------------------------------------------
// Amount formatting
// ---------------------------------------------------------------------------

const amountFormatters = new Map<string, Intl.NumberFormat>();

/**
 * "2500" / "INR" -> "₹2,500". Unknown currencies fall back to the raw
 * three-letter code so a value is never rendered as blank.
 */
export function formatAmount(amount: number, currency: string): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const code = (currency || "INR").toUpperCase();

  let formatter = amountFormatters.get(code);
  if (!formatter) {
    try {
      formatter = new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: code,
        currencyDisplay: "narrowSymbol",
        maximumFractionDigits: 2,
      });
    } catch {
      formatter = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
    }
    amountFormatters.set(code, formatter);
  }

  const formatted = formatter.format(safeAmount);
  return formatted.includes("₹") ? formatted : `${formatted} ${code}`;
}

// ---------------------------------------------------------------------------
// API shapes
// ---------------------------------------------------------------------------

export interface PaymentBooking {
  id: string;
  status: string;
  paymentStatus: BookingPaymentStatus;
  totalAmount: number;
  currency: string;
  turfName: string;
  slotDate: string | null;
  slotStartTime: string | null;
  slotEndTime: string | null;
}

export interface PaymentUser {
  id: string;
  name: string;
  email: string;
}

export interface Payment {
  id: string;
  bookingId: string;
  userId: string;
  amount: number;
  currency: string;
  provider: "stripe";
  status: PaymentStatus;
  /** Stripe PaymentIntent id (`pi_…`), null until the payment is confirmed. */
  transactionId: string | null;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
  /** Present when the query populated the booking reference. */
  booking: PaymentBooking | null;
  /** Present when the query populated the paying user (admin lists). */
  user: PaymentUser | null;
}

export type PaymentPagination = TurfPagination;

export interface PaymentSummary {
  total: number;
  pending: number;
  paid: number;
  failed: number;
  refunded: number;
}

export interface PaymentListData {
  payments: Payment[];
  pagination: PaymentPagination;
  summary: PaymentSummary;
}

export interface CheckoutSessionData {
  payment: Payment;
  /** Stripe Checkout URL — the browser is redirected here to pay. */
  url: string;
}

// ---------------------------------------------------------------------------
// URL filters (shared by the player and admin history pages)
// ---------------------------------------------------------------------------

export interface PaymentFiltersState {
  status: PaymentStatusFilter;
  page: number;
}

export function createDefaultPaymentFilters(): PaymentFiltersState {
  return { status: "all", page: 1 };
}

export function parsePaymentFilters(params: URLSearchParams): PaymentFiltersState {
  const statusParam = params.get("status");
  const status = isPaymentStatusFilter(statusParam) ? statusParam : "all";

  const pageRaw = params.get("page");
  const pageNumber = pageRaw && /^\d+$/.test(pageRaw) ? Number(pageRaw) : 1;
  const page = Math.min(Math.max(pageNumber, 1), 100_000);

  return { status, page };
}

export function paymentFiltersToHref(
  pathname: string,
  filters: PaymentFiltersState,
): string {
  const params = new URLSearchParams();
  if (filters.status !== "all") params.set("status", filters.status);
  if (filters.page > 1) params.set("page", String(filters.page));
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}

// ---------------------------------------------------------------------------
// API calls
// ---------------------------------------------------------------------------

/**
 * POST /api/payments/checkout — opens Stripe Checkout for one of the
 * player's own bookings. Only `bookingId` is sent: the server prices it.
 */
export async function createCheckoutSession(
  bookingId: string,
): Promise<CheckoutSessionData> {
  const data = await apiRequest<CheckoutSessionData>("/api/payments/checkout", {
    method: "POST",
    body: { bookingId },
  });
  return data;
}

/** GET /api/payments — the signed-in user's own payment history. */
export function getMyPayments(
  filters: PaymentFiltersState,
  signal?: AbortSignal,
): Promise<PaymentListData> {
  const query = new URLSearchParams();
  if (filters.status !== "all") query.set("status", filters.status);
  if (filters.page > 1) query.set("page", String(filters.page));
  const suffix = query.toString();
  return apiRequest<PaymentListData>(
    `/api/payments${suffix ? `?${suffix}` : ""}`,
    { signal },
  );
}

/** GET /api/payments/manage — every payment record (admin only). */
export function getAllPayments(
  filters: PaymentFiltersState,
  signal?: AbortSignal,
): Promise<PaymentListData> {
  const query = new URLSearchParams();
  if (filters.status !== "all") query.set("status", filters.status);
  if (filters.page > 1) query.set("page", String(filters.page));
  const suffix = query.toString();
  return apiRequest<PaymentListData>(
    `/api/payments/manage${suffix ? `?${suffix}` : ""}`,
    { signal },
  );
}

/** GET /api/payments/:id — one payment (its owner or an admin). */
export async function getPayment(
  id: string,
  signal?: AbortSignal,
): Promise<Payment> {
  const data = await apiRequest<{ payment: Payment }>(
    `/api/payments/${encodeURIComponent(id)}`,
    { signal },
  );
  return data.payment;
}

/** GET /api/payments/booking/:bookingId — latest attempt for one booking. */
export async function getBookingPayment(
  bookingId: string,
  signal?: AbortSignal,
): Promise<Payment | null> {
  const data = await apiRequest<{ payment: Payment | null }>(
    `/api/payments/booking/${encodeURIComponent(bookingId)}`,
    { signal },
  );
  return data.payment;
}
