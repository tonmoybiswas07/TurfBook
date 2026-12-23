import { Schema, model, type HydratedDocument, type Types } from "mongoose";
import {
  PAYMENT_STATUSES,
  type PaymentStatus,
} from "../constants/booking.js";

export interface IPayment {
  /** The booking this payment belongs to. */
  booking: Types.ObjectId;
  /** The user who paid (or will pay). */
  user: Types.ObjectId;
  amount: number;
  currency: string;
  /** Payment gateway. Stripe is the only provider in the TurfBook stack. */
  provider: "stripe";
  /** Gateway reference (for example a Stripe PaymentIntent id). Optional until Stripe is wired up. */
  providerPaymentId?: string;
  status: PaymentStatus;
  paidAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type PaymentDocument = HydratedDocument<IPayment>;

const paymentSchema = new Schema<IPayment>(
  {
    booking: {
      type: Schema.Types.ObjectId,
      ref: "Booking",
      required: [true, "Booking is required"],
    },
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User is required"],
    },
    amount: {
      type: Number,
      required: [true, "Amount is required"],
      min: [0, "Amount cannot be negative"],
    },
    currency: {
      type: String,
      default: "USD",
      uppercase: true,
      trim: true,
      match: [/^[A-Z]{3}$/, "Currency must be a 3-letter ISO code, e.g. USD"],
    },
    provider: {
      type: String,
      enum: {
        values: ["stripe"],
        message: "Provider must be stripe",
      },
      default: "stripe",
    },
    providerPaymentId: { type: String, trim: true },
    status: {
      type: String,
      enum: {
        values: PAYMENT_STATUSES,
        message: "Status must be pending, paid, failed or refunded",
      },
      default: "pending",
    },
    paidAt: { type: Date, default: null },
  },
  { timestamps: true },
);

paymentSchema.index({ booking: 1 });
paymentSchema.index({ user: 1, createdAt: -1 });

// A gateway payment id must be unique, while pending payments may omit it.
paymentSchema.index({ providerPaymentId: 1 }, { unique: true, sparse: true });

export const Payment = model<IPayment>("Payment", paymentSchema);
