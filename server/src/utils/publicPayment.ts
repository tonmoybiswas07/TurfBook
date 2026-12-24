import { Types } from "mongoose";
import type {
  BookingPaymentStatus,
  BookingStatus,
  PaymentStatus,
} from "../constants/booking.js";
import type { PaymentDocument } from "../models/Payment.js";

/** Compact booking summary attached to a payment (list/detail views). */
export interface PublicPaymentBooking {
  id: string;
  status: BookingStatus;
  paymentStatus: BookingPaymentStatus;
  totalAmount: number;
  currency: string;
  turfName: string;
  slotDate: string | null;
  slotStartTime: string | null;
  slotEndTime: string | null;
}

export interface PublicPaymentUser {
  id: string;
  name: string;
  email: string;
}

/**
 * Safe payment shape sent to clients. Secrets (secret keys, webhook secrets)
 * never appear here — only the booking, user, amount and gateway references.
 */
export interface PublicPayment {
  id: string;
  bookingId: string;
  userId: string;
  amount: number;
  currency: string;
  provider: "stripe";
  status: PaymentStatus;
  /** Stripe PaymentIntent id (`pi_…`), null until the payment is confirmed. */
  transactionId: string | null;
  paidAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  /** Present when the query populated the booking reference. */
  booking: PublicPaymentBooking | null;
  /** Present when the query populated the paying user. */
  user: PublicPaymentUser | null;
}

interface PopulatedBooking {
  _id: Types.ObjectId;
  status: BookingStatus;
  paymentStatus?: BookingPaymentStatus;
  totalAmount: number;
  currency: string;
  turf?: { _id: Types.ObjectId; name: string } | Types.ObjectId | null;
  slot?:
    | {
        _id: Types.ObjectId;
        date: Date;
        startTime: string;
        endTime: string;
      }
    | Types.ObjectId
    | null;
}

interface PopulatedUser {
  _id: Types.ObjectId;
  name: string;
  email: string;
}

function isObjectId(value: unknown): value is Types.ObjectId {
  return value instanceof Types.ObjectId;
}

/**
 * Id of a reference that may be a raw ObjectId or an already-populated
 * document (populated mongoose documents do not stringify to their id).
 */
export function refId(value: unknown): string {
  if (value instanceof Types.ObjectId) return value.toString();
  if (
    typeof value === "object" &&
    value !== null &&
    "_id" in value &&
    (value as { _id: unknown })._id instanceof Types.ObjectId
  ) {
    return ((value as { _id: Types.ObjectId })._id).toString();
  }
  return "";
}

function formatDateOnlySafe(value: Date | string | undefined): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10);
}

/** Maps a payment document (optionally populated with booking and user). */
export function toPublicPayment(payment: PaymentDocument): PublicPayment {
  const rawBooking = payment.booking as unknown as
    | PopulatedBooking
    | Types.ObjectId;
  const rawUser = payment.user as unknown as PopulatedUser | Types.ObjectId;

  // `booking` is only a full summary when the query populated the reference;
  // otherwise it stays null and clients use the always-present `bookingId`.
  let booking: PublicPaymentBooking | null = null;
  if (
    typeof rawBooking === "object" &&
    rawBooking !== null &&
    !isObjectId(rawBooking) &&
    "totalAmount" in rawBooking
  ) {
    const turfName =
      typeof rawBooking.turf === "object" &&
      rawBooking.turf !== null &&
      !isObjectId(rawBooking.turf) &&
      "name" in rawBooking.turf
        ? rawBooking.turf.name
        : "Unknown turf";

    const slot =
      typeof rawBooking.slot === "object" &&
      rawBooking.slot !== null &&
      !isObjectId(rawBooking.slot)
        ? rawBooking.slot
        : null;

    booking = {
      id: rawBooking._id.toString(),
      status: rawBooking.status,
      paymentStatus: rawBooking.paymentStatus ?? "unpaid",
      totalAmount: rawBooking.totalAmount,
      currency: rawBooking.currency,
      turfName,
      slotDate: slot ? formatDateOnlySafe(slot.date) : null,
      slotStartTime: slot ? slot.startTime : null,
      slotEndTime: slot ? slot.endTime : null,
    };
  }

  // `user` is only filled when the query populated the reference; otherwise
  // clients already know the payer from the session and can use `userId`.
  const user: PublicPaymentUser | null =
    typeof rawUser === "object" &&
    rawUser !== null &&
    !isObjectId(rawUser) &&
    "email" in rawUser
      ? { id: rawUser._id.toString(), name: rawUser.name, email: rawUser.email }
      : null;

  return {
    id: payment._id.toString(),
    bookingId: refId(payment.booking),
    userId: refId(payment.user),
    amount: payment.amount,
    currency: payment.currency,
    provider: "stripe",
    status: payment.status,
    transactionId: payment.transactionId ?? null,
    paidAt: payment.paidAt ?? null,
    createdAt: payment.createdAt,
    updatedAt: payment.updatedAt,
    booking,
    user,
  };
}
