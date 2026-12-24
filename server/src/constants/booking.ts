/** 24-hour clock time in HH:mm format, for example "06:00" or "21:30". */
export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Whether a bookable time slot is open, already taken, or manually closed. */
export const SLOT_STATUSES = ["available", "booked", "blocked"] as const;
export type SlotStatus = (typeof SLOT_STATUSES)[number];

/** Statuses an owner (or admin) may set manually. "booked" is managed by bookings. */
export const SLOT_EDITABLE_STATUSES = ["available", "blocked"] as const;
export type SlotEditableStatus = (typeof SLOT_EDITABLE_STATUSES)[number];

/** Status filter accepted by slot management lists. */
export const SLOT_STATUS_FILTERS = ["all", ...SLOT_STATUSES] as const;
export type SlotStatusFilter = (typeof SLOT_STATUS_FILTERS)[number];

/**
 * Lifecycle of a booking.
 *   pending  -> created by a player, waiting for the turf owner
 *   approved -> accepted by the owner (slot stays booked)
 *   rejected -> declined by the owner (slot is released)
 *   cancelled-> cancelled by the player or an admin (slot is released)
 *   completed-> the game has been played (slot stays booked)
 */
export const BOOKING_STATUSES = [
  "pending",
  "approved",
  "rejected",
  "cancelled",
  "completed",
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

/** Status filter accepted by booking lists. */
export const BOOKING_STATUS_FILTERS = ["all", ...BOOKING_STATUSES] as const;
export type BookingStatusFilter = (typeof BOOKING_STATUS_FILTERS)[number];

/** Statuses that still hold a slot. There can only be one per slot. */
export const ACTIVE_BOOKING_STATUSES = ["pending", "approved"] as const satisfies readonly BookingStatus[];

/** Bookings are stored in Indian rupees, matching the INR prices in the UI. */
export const BOOKING_CURRENCY = "INR";

/**
 * Whether the money for a booking has been received. It is only set to
 * "paid" after Stripe confirms the payment through a signed webhook —
 * never from a browser redirect.
 */
export const BOOKING_PAYMENT_STATUSES = ["unpaid", "paid"] as const;
export type BookingPaymentStatus = (typeof BOOKING_PAYMENT_STATUSES)[number];

/** Booking states a player may pay for online (Stage 5). */
export const PAYABLE_BOOKING_STATUSES = [
  "pending",
  "approved",
] as const satisfies readonly BookingStatus[];

/** Lifecycle of a payment record (Stripe Checkout, Stage 5). */
export const PAYMENT_STATUSES = [
  "pending",
  "paid",
  "failed",
  "refunded",
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
