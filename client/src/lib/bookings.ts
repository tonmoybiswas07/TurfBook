/**
 * Slot and booking domain types, date/status helpers and API calls.
 *
 * Mirrors the backend Stage 4 contract:
 *   - slots are hourly windows on a calendar day (YYYY-MM-DD, IST "today");
 *   - bookings start as "pending" and are approved/rejected by the turf owner;
 *   - the API calculates prices and statuses — clients only send a slot id.
 */
import { apiRequest } from "@/lib/api";
import {
  formatTimeRange,
  isValidTurfId,
  TURF_ID_PATTERN,
  TURF_TIME_PATTERN,
  type Turf,
  type TurfAddress,
  type TurfListData,
  type TurfPagination,
} from "@/lib/turfs";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const SLOT_STATUSES = ["available", "booked", "blocked"] as const;
export type SlotStatus = (typeof SLOT_STATUSES)[number];

export const SLOT_EDITABLE_STATUSES = ["available", "blocked"] as const;
export type SlotEditableStatus = (typeof SLOT_EDITABLE_STATUSES)[number];

export const SLOT_STATUS_FILTERS = ["all", ...SLOT_STATUSES] as const;
export type SlotStatusFilter = (typeof SLOT_STATUS_FILTERS)[number];

export const BOOKING_STATUSES = [
  "pending",
  "approved",
  "rejected",
  "cancelled",
  "completed",
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const BOOKING_STATUS_FILTERS = ["all", ...BOOKING_STATUSES] as const;
export type BookingStatusFilter = (typeof BOOKING_STATUS_FILTERS)[number];

export const BOOKING_CURRENCY = "INR";
export const DEFAULT_SLOT_PAGE_SIZE = 50;
export const DEFAULT_BOOKING_PAGE_SIZE = 10;
export const MAX_SLOT_PRICE = 1_000_000;
export const BOOKING_ID_PATTERN = TURF_ID_PATTERN;

export function isValidSlotId(value: string | null | undefined): value is string {
  return typeof value === "string" && BOOKING_ID_PATTERN.test(value);
}

export function isValidBookingId(value: string | null | undefined): value is string {
  return typeof value === "string" && BOOKING_ID_PATTERN.test(value);
}

// ---------------------------------------------------------------------------
// Status presentation
// ---------------------------------------------------------------------------

export interface StatusMeta {
  label: string;
  description: string;
  /** Badge classes: background, border and text colour. */
  className: string;
  dotClassName: string;
}

export const SLOT_STATUS_META: Record<SlotStatus, StatusMeta> = {
  available: {
    label: "Available",
    description: "Open for players to book.",
    className: "border-pitch-400/35 bg-pitch-400/10 text-pitch-200",
    dotClassName: "bg-pitch-400",
  },
  booked: {
    label: "Booked",
    description: "Held by a pending or approved booking. Locked from edits.",
    className: "border-sky-400/35 bg-sky-400/10 text-sky-200",
    dotClassName: "bg-sky-400",
  },
  blocked: {
    label: "Blocked",
    description: "Manually closed by the owner. Hidden from players.",
    className: "border-amber-400/35 bg-amber-400/10 text-amber-200",
    dotClassName: "bg-amber-400",
  },
};

export const BOOKING_STATUS_META: Record<BookingStatus, StatusMeta> = {
  pending: {
    label: "Pending",
    description: "Waiting for the turf owner to review the request.",
    className: "border-amber-400/35 bg-amber-400/10 text-amber-200",
    dotClassName: "bg-amber-400",
  },
  approved: {
    label: "Approved",
    description: "Confirmed by the turf owner. See you on the pitch!",
    className: "border-pitch-400/35 bg-pitch-400/10 text-pitch-200",
    dotClassName: "bg-pitch-400",
  },
  rejected: {
    label: "Rejected",
    description: "The turf owner declined this request. The slot was released.",
    className: "border-red-400/35 bg-red-400/10 text-red-200",
    dotClassName: "bg-red-400",
  },
  cancelled: {
    label: "Cancelled",
    description: "This booking was cancelled and the slot was released.",
    className: "border-white/20 bg-white/[0.06] text-mist-200",
    dotClassName: "bg-mist-400",
  },
  completed: {
    label: "Completed",
    description: "This booking has been marked as played.",
    className: "border-violet-400/35 bg-violet-400/10 text-violet-200",
    dotClassName: "bg-violet-400",
  },
};

export function isSlotStatus(value: unknown): value is SlotStatus {
  return (
    typeof value === "string" &&
    (SLOT_STATUSES as readonly string[]).includes(value)
  );
}

export function isSlotStatusFilter(value: unknown): value is SlotStatusFilter {
  return (
    typeof value === "string" &&
    (SLOT_STATUS_FILTERS as readonly string[]).includes(value)
  );
}

export function isBookingStatus(value: unknown): value is BookingStatus {
  return (
    typeof value === "string" &&
    (BOOKING_STATUSES as readonly string[]).includes(value)
  );
}

export function isBookingStatusFilter(
  value: unknown,
): value is BookingStatusFilter {
  return (
    typeof value === "string" &&
    (BOOKING_STATUS_FILTERS as readonly string[]).includes(value)
  );
}

// ---------------------------------------------------------------------------
// API shapes
// ---------------------------------------------------------------------------

export interface Slot {
  id: string;
  turf: { id: string; name: string };
  /** Calendar day in YYYY-MM-DD format. */
  date: string;
  startTime: string;
  endTime: string;
  price: number;
  status: SlotStatus;
  createdAt: string;
  updatedAt: string;
}

export type SlotPagination = TurfPagination;

export interface SlotListData {
  slots: Slot[];
  pagination: SlotPagination;
}

export interface SlotCreatePayload {
  turfId: string;
  date: string;
  startTime: string;
  endTime: string;
  price?: number;
  status: SlotEditableStatus;
}

export interface SlotUpdatePayload {
  date?: string;
  startTime?: string;
  endTime?: string;
  price?: number;
  status?: SlotEditableStatus;
}

export interface BookingUser {
  id: string;
  name: string;
  email: string;
}

export interface BookingTurf {
  id: string;
  name: string;
  address: TurfAddress;
  images: string[];
  owner: { id: string; name: string };
}

export interface BookingSlot {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  price: number;
  status: SlotStatus;
}

export interface Booking {
  id: string;
  status: BookingStatus;
  totalAmount: number;
  currency: string;
  /**
   * Stage 5: "paid" once the Stripe webhook confirmed the payment. Pending and
   * approved bookings can still be "unpaid" and show a Pay now button.
   */
  paymentStatus: "unpaid" | "paid";
  cancelledAt: string | null;
  user: BookingUser;
  turf: BookingTurf;
  slot: BookingSlot | null;
  createdAt: string;
  updatedAt: string;
}

export type BookingPagination = TurfPagination;

export interface BookingSummary {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
  cancelled: number;
  completed: number;
}

export interface BookingListData {
  bookings: Booking[];
  pagination: BookingPagination;
  summary: BookingSummary;
}

// ---------------------------------------------------------------------------
// Calendar-day helpers (venue days follow IST, matching the API)
// ---------------------------------------------------------------------------

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const IST_OFFSET_MS = (5 * 60 + 30) * 60_000;

/** True for a real calendar date in YYYY-MM-DD form (rejects 2026-02-30). */
export function isValidDateKey(
  value: string | null | undefined,
): value is string {
  if (typeof value !== "string" || !DATE_KEY_PATTERN.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

/** Today's date in India as YYYY-MM-DD. */
export function todayDateKey(now: Date = new Date()): string {
  return new Date(now.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

/** The date `days` from today (negative for past) as YYYY-MM-DD. */
export function dateKeyOffset(days: number, from: Date = new Date()): string {
  const date = new Date(`${todayDateKey(from)}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** "2026-12-26" -> "Sat, 26 Dec 2026" (UTC-safe, no timezone drift). */
export function formatDateKey(
  dateKey: string,
  options: { weekday?: boolean; year?: boolean } = {},
): string {
  if (!isValidDateKey(dateKey)) return dateKey || "—";
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    weekday: options.weekday ? "short" : undefined,
    day: "numeric",
    month: "short",
    year: options.year === false ? undefined : "numeric",
  });
  return formatter.format(date);
}

/** "Today" / "Tomorrow" / "Sat" for compact date chips. */
export function relativeDayLabel(dateKey: string, today = todayDateKey()): string {
  if (dateKey === today) return "Today";
  if (dateKey === dateKeyOffset(1, new Date(`${today}T12:00:00.000Z`))) {
    return "Tomorrow";
  }
  if (!isValidDateKey(dateKey)) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    weekday: "short",
  }).format(new Date(`${dateKey}T00:00:00.000Z`));
}

/** Calendar keys for today and the next `count - 1` days. */
export function upcomingDateKeys(count: number): string[] {
  const today = todayDateKey();
  const base = new Date(`${today}T00:00:00.000Z`);
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(base);
    date.setUTCDate(date.getUTCDate() + index);
    return date.toISOString().slice(0, 10);
  });
}

export function isPastDateKey(dateKey: string, today = todayDateKey()): boolean {
  return isValidDateKey(dateKey) && dateKey < today;
}

// ---------------------------------------------------------------------------
// Slot / time formatters
// ---------------------------------------------------------------------------

function timeToMinutes(time: string): number | null {
  if (!TURF_TIME_PATTERN.test(time)) return null;
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

/** Minutes between two HH:mm times, or 0 for malformed / reversed ranges. */
export function slotDurationMinutes(startTime: string, endTime: string): number {
  const start = timeToMinutes(startTime);
  const end = timeToMinutes(endTime);
  if (start === null || end === null || end <= start) return 0;
  return end - start;
}

/** 60 -> "1 hr", 90 -> "1 hr 30 min", 45 -> "45 min". */
export function formatDuration(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  if (safe < 60) return `${safe} min`;
  const hours = Math.floor(safe / 60);
  const rest = safe % 60;
  return rest === 0 ? `${hours} hr` : `${hours} hr ${rest} min`;
}

export function formatSlotTime(slot: {
  startTime: string;
  endTime: string;
}): string {
  return formatTimeRange(slot.startTime, slot.endTime);
}

export function formatSlotDuration(slot: {
  startTime: string;
  endTime: string;
}): string {
  return formatDuration(slotDurationMinutes(slot.startTime, slot.endTime));
}

export function formatBookingDateTime(booking: Booking): string {
  if (!booking.slot) return "Slot details unavailable";
  return `${formatDateKey(booking.slot.date, { weekday: true })} · ${formatTimeRange(booking.slot.startTime, booking.slot.endTime)}`;
}

/** A player may cancel pending/approved bookings until the slot day arrives. */
export function canCancelBooking(
  booking: Pick<Booking, "status" | "slot">,
  today = todayDateKey(),
): boolean {
  if (booking.status !== "pending" && booking.status !== "approved") {
    return false;
  }
  if (!booking.slot) return false;
  return booking.slot.date >= today;
}

/**
 * Stage 5: a player can pay online while the booking is still payable
 * (pending/approved) and the Stripe webhook has not marked it paid yet.
 */
export function canPayForBooking(
  booking: Pick<Booking, "status" | "paymentStatus">,
): boolean {
  if (booking.paymentStatus === "paid") return false;
  return booking.status === "pending" || booking.status === "approved";
}

/** A slot with any status other than "available" cannot be booked. */
export function isSlotBookable(
  slot: Pick<Slot, "status" | "date">,
  today = todayDateKey(),
): boolean {
  return slot.status === "available" && slot.date >= today;
}

export function slotStatusLabel(status: SlotStatus): string {
  return SLOT_STATUS_META[status]?.label ?? status;
}

export function bookingStatusLabel(status: BookingStatus): string {
  return BOOKING_STATUS_META[status]?.label ?? status;
}

/** Formats a timestamp for booking details, e.g. "23 Dec 2026, 4:05 pm". */
export function formatTimestamp(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

// ---------------------------------------------------------------------------
// Slot management URL filters
// ---------------------------------------------------------------------------

export interface SlotFiltersState {
  turfId: string;
  /** Empty string means "every date". */
  date: string;
  status: SlotStatusFilter;
  page: number;
}

export function createDefaultSlotFilters(): SlotFiltersState {
  return { turfId: "", date: "", status: "all", page: 1 };
}

export function parseSlotFilters(params: URLSearchParams): SlotFiltersState {
  const turfParam = params.get("turfId");
  const turfId = turfParam && isValidTurfId(turfParam) ? turfParam : "";

  const dateParam = params.get("date") ?? "";
  const date = isValidDateKey(dateParam) ? dateParam : "";

  const statusParam = params.get("status");
  const status = isSlotStatusFilter(statusParam) ? statusParam : "all";

  const pageRaw = params.get("page");
  const pageNumber = pageRaw && /^\d+$/.test(pageRaw) ? Number(pageRaw) : 1;
  const page = Math.min(Math.max(pageNumber, 1), 100_000);

  return { turfId, date, status, page };
}

export function slotFiltersToSearchParams(filters: SlotFiltersState): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.turfId) params.set("turfId", filters.turfId);
  if (filters.date) params.set("date", filters.date);
  if (filters.status !== "all") params.set("status", filters.status);
  if (filters.page > 1) params.set("page", String(filters.page));
  return params;
}

export function slotFiltersToHref(
  pathname: string,
  filters: SlotFiltersState,
): string {
  const query = slotFiltersToSearchParams(filters).toString();
  return query ? `${pathname}?${query}` : pathname;
}

export function isDefaultSlotFilters(filters: SlotFiltersState): boolean {
  return (
    !filters.turfId &&
    !filters.date &&
    filters.status === "all" &&
    filters.page === 1
  );
}

// ---------------------------------------------------------------------------
// Booking list URL filters
// ---------------------------------------------------------------------------

export interface BookingFiltersState {
  status: BookingStatusFilter;
  page: number;
  /** Only used on owner/admin management lists. */
  turfId: string;
}

export function createDefaultBookingFilters(): BookingFiltersState {
  return { status: "all", page: 1, turfId: "" };
}

export function parseBookingFilters(
  params: URLSearchParams,
  options: { includeTurf?: boolean } = {},
): BookingFiltersState {
  const statusParam = params.get("status");
  const status = isBookingStatusFilter(statusParam) ? statusParam : "all";

  const turfParam = params.get("turfId");
  const turfId =
    options.includeTurf && turfParam && isValidTurfId(turfParam)
      ? turfParam
      : "";

  const pageRaw = params.get("page");
  const pageNumber = pageRaw && /^\d+$/.test(pageRaw) ? Number(pageRaw) : 1;
  const page = Math.min(Math.max(pageNumber, 1), 100_000);

  return { status, page, turfId };
}

export function bookingFiltersToHref(
  pathname: string,
  filters: BookingFiltersState,
  options: { includeTurf?: boolean } = {},
): string {
  const params = new URLSearchParams();
  if (filters.status !== "all") params.set("status", filters.status);
  if (options.includeTurf && filters.turfId) params.set("turfId", filters.turfId);
  if (filters.page > 1) params.set("page", String(filters.page));
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}

// ---------------------------------------------------------------------------
// API calls
// ---------------------------------------------------------------------------

/** GET /api/turfs/:id/slots?date=YYYY-MM-DD — public available slots. */
export async function getPublicTurfSlots(
  turfId: string,
  date: string,
  signal?: AbortSignal,
): Promise<Slot[]> {
  const data = await apiRequest<{ slots: Slot[] }>(
    `/api/turfs/${encodeURIComponent(turfId)}/slots?date=${encodeURIComponent(date)}`,
    { signal },
  );
  return data.slots;
}

/** GET /api/slots/:id — public slot details for the booking confirmation. */
export async function getPublicSlot(
  slotId: string,
  signal?: AbortSignal,
): Promise<Slot> {
  const data = await apiRequest<{ slot: Slot }>(
    `/api/slots/${encodeURIComponent(slotId)}`,
    { signal },
  );
  return data.slot;
}

/** GET /api/turfs/manage?sort=name_asc&limit=50 — turfs a manager can edit. */
export async function getManageableTurfs(signal?: AbortSignal): Promise<Turf[]> {
  const data = await apiRequest<TurfListData>(
    "/api/turfs/manage?sort=name_asc&limit=50",
    { signal },
  );
  return data.turfs;
}

/** GET /api/slots/manage — owners' own slots or every slot for admins. */
export function getManagedSlots(
  filters: SlotFiltersState,
  signal?: AbortSignal,
): Promise<SlotListData> {
  const query = slotFiltersToSearchParams(filters).toString();
  return apiRequest<SlotListData>(
    `/api/slots/manage${query ? `?${query}` : ""}`,
    { signal },
  );
}

/** GET /api/slots/manage/:id — one manageable slot. */
export async function getManagedSlot(
  id: string,
  signal?: AbortSignal,
): Promise<Slot> {
  const data = await apiRequest<{ slot: Slot }>(
    `/api/slots/manage/${encodeURIComponent(id)}`,
    { signal },
  );
  return data.slot;
}

/** POST /api/slots — create an hourly slot. */
export async function createSlot(payload: SlotCreatePayload): Promise<Slot> {
  const data = await apiRequest<{ slot: Slot }>("/api/slots", {
    method: "POST",
    body: payload,
  });
  return data.slot;
}

/** PATCH /api/slots/:id — update an available or blocked slot. */
export async function updateSlot(
  id: string,
  payload: SlotUpdatePayload,
): Promise<Slot> {
  const data = await apiRequest<{ slot: Slot }>(
    `/api/slots/${encodeURIComponent(id)}`,
    { method: "PATCH", body: payload },
  );
  return data.slot;
}

/** DELETE /api/slots/:id — remove an unbooked slot. */
export async function deleteSlot(id: string): Promise<void> {
  await apiRequest<null>(`/api/slots/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

/** POST /api/bookings — request a slot. The server sets price and status. */
export async function createBooking(slotId: string): Promise<Booking> {
  const data = await apiRequest<{ booking: Booking }>("/api/bookings", {
    method: "POST",
    body: { slotId },
  });
  return data.booking;
}

function bookingListQuery(
  filters: BookingFiltersState,
  options: { includeTurf?: boolean } = {},
): string {
  const params = new URLSearchParams();
  if (filters.status !== "all") params.set("status", filters.status);
  if (options.includeTurf && filters.turfId) params.set("turfId", filters.turfId);
  if (filters.page > 1) params.set("page", String(filters.page));
  return params.toString();
}

/** GET /api/bookings — the signed-in player's own bookings. */
export function getMyBookings(
  filters: BookingFiltersState,
  signal?: AbortSignal,
): Promise<BookingListData> {
  const query = bookingListQuery(filters);
  return apiRequest<BookingListData>(
    `/api/bookings${query ? `?${query}` : ""}`,
    { signal },
  );
}

/** GET /api/bookings/:id — one booking (its player or an admin). */
export async function getMyBooking(
  id: string,
  signal?: AbortSignal,
): Promise<Booking> {
  const data = await apiRequest<{ booking: Booking }>(
    `/api/bookings/${encodeURIComponent(id)}`,
    { signal },
  );
  return data.booking;
}

/** PATCH /api/bookings/:id/cancel — cancel an eligible booking. */
export async function cancelBooking(id: string): Promise<Booking> {
  const data = await apiRequest<{ booking: Booking }>(
    `/api/bookings/${encodeURIComponent(id)}/cancel`,
    { method: "PATCH" },
  );
  return data.booking;
}

/** GET /api/bookings/manage — owner's own-turf bookings or all for admins. */
export function getManagedBookings(
  filters: BookingFiltersState,
  signal?: AbortSignal,
): Promise<BookingListData> {
  const query = bookingListQuery(filters, { includeTurf: true });
  return apiRequest<BookingListData>(
    `/api/bookings/manage${query ? `?${query}` : ""}`,
    { signal },
  );
}

/** GET /api/bookings/manage/:id — one booking for its turf owner or admin. */
export async function getManagedBooking(
  id: string,
  signal?: AbortSignal,
): Promise<Booking> {
  const data = await apiRequest<{ booking: Booking }>(
    `/api/bookings/manage/${encodeURIComponent(id)}`,
    { signal },
  );
  return data.booking;
}

/** PATCH /api/bookings/:id/approve — pending -> approved. */
export async function approveBooking(id: string): Promise<Booking> {
  const data = await apiRequest<{ booking: Booking }>(
    `/api/bookings/${encodeURIComponent(id)}/approve`,
    { method: "PATCH" },
  );
  return data.booking;
}

/** PATCH /api/bookings/:id/reject — pending -> rejected, slot released. */
export async function rejectBooking(id: string): Promise<Booking> {
  const data = await apiRequest<{ booking: Booking }>(
    `/api/bookings/${encodeURIComponent(id)}/reject`,
    { method: "PATCH" },
  );
  return data.booking;
}

/** PATCH /api/bookings/:id/complete — approved -> completed. */
export async function completeBooking(id: string): Promise<Booking> {
  const data = await apiRequest<{ booking: Booking }>(
    `/api/bookings/${encodeURIComponent(id)}/complete`,
    { method: "PATCH" },
  );
  return data.booking;
}

/** Shared local-validation helper for slot forms (HH:mm + ordering). */
export function validateSlotTimes(
  startTime: string,
  endTime: string,
): { startTime?: string; endTime?: string } {
  const errors: { startTime?: string; endTime?: string } = {};
  const start = startTime.trim();
  const end = endTime.trim();

  if (!start) errors.startTime = "Start time is required.";
  else if (!TURF_TIME_PATTERN.test(start)) {
    errors.startTime = "Use HH:mm (24-hour) format, for example 07:00.";
  }

  if (!end) errors.endTime = "End time is required.";
  else if (!TURF_TIME_PATTERN.test(end)) {
    errors.endTime = "Use HH:mm (24-hour) format, for example 08:00.";
  }

  if (!errors.startTime && !errors.endTime && end <= start) {
    errors.endTime = "End time must be after start time.";
  }

  return errors;
}
