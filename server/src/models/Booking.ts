import { Schema, model, type HydratedDocument, type Types } from "mongoose";
import {
  BOOKING_PAYMENT_STATUSES,
  BOOKING_STATUSES,
  type BookingPaymentStatus,
  type BookingStatus,
} from "../constants/booking.js";

export interface IBooking {
  /** The player who made the booking. */
  user: Types.ObjectId;
  /** The turf being booked (kept for fast lookups; must match slot.turf). */
  turf: Types.ObjectId;
  /** The reserved time slot. */
  slot: Types.ObjectId;
  status: BookingStatus;
  totalAmount: number;
  currency: string;
  /** "paid" only after Stripe confirms the payment via webhook (Stage 5). */
  paymentStatus: BookingPaymentStatus;
  cancelledAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type BookingDocument = HydratedDocument<IBooking>;

const bookingSchema = new Schema<IBooking>(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User is required"],
    },
    turf: {
      type: Schema.Types.ObjectId,
      ref: "Turf",
      required: [true, "Turf is required"],
    },
    slot: {
      type: Schema.Types.ObjectId,
      ref: "Slot",
      required: [true, "Slot is required"],
    },
    status: {
      type: String,
      enum: {
        values: BOOKING_STATUSES,
        message:
          "Status must be pending, approved, rejected, cancelled or completed",
      },
      default: "pending",
    },
    totalAmount: {
      type: Number,
      required: [true, "Total amount is required"],
      min: [0, "Total amount cannot be negative"],
    },
    currency: {
      type: String,
      default: "INR",
      uppercase: true,
      trim: true,
      match: [/^[A-Z]{3}$/, "Currency must be a 3-letter ISO code, e.g. INR"],
    },
    paymentStatus: {
      type: String,
      enum: {
        values: BOOKING_PAYMENT_STATUSES,
        message: "Payment status must be unpaid or paid",
      },
      default: "unpaid",
    },
    cancelledAt: { type: Date, default: null },
  },
  { timestamps: true },
);

// "My bookings" / "bookings for my turf", newest first.
bookingSchema.index({ user: 1, createdAt: -1 });
bookingSchema.index({ turf: 1, createdAt: -1 });

// Finding the active booking(s) for a slot.
bookingSchema.index({ slot: 1, status: 1 });

export const Booking = model<IBooking>("Booking", bookingSchema);
