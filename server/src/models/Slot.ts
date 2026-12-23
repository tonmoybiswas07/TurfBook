import { Schema, model, type HydratedDocument, type Types } from "mongoose";
import {
  SLOT_STATUSES,
  TIME_PATTERN,
  type SlotStatus,
} from "../constants/booking.js";

export interface ISlot {
  /** The turf this slot belongs to. */
  turf: Types.ObjectId;
  /** Calendar day of the slot (store as midnight UTC so one day = one value). */
  date: Date;
  /** Start time in HH:mm (24-hour) format. */
  startTime: string;
  /** End time in HH:mm (24-hour) format. Must be after startTime. */
  endTime: string;
  price: number;
  status: SlotStatus;
  createdAt: Date;
  updatedAt: Date;
}

export type SlotDocument = HydratedDocument<ISlot>;

const slotSchema = new Schema<ISlot>(
  {
    turf: {
      type: Schema.Types.ObjectId,
      ref: "Turf",
      required: [true, "Turf is required"],
    },
    date: {
      type: Date,
      required: [true, "Date is required"],
    },
    startTime: {
      type: String,
      required: [true, "Start time is required"],
      match: [TIME_PATTERN, "Start time must use HH:mm format"],
    },
    endTime: {
      type: String,
      required: [true, "End time is required"],
      match: [TIME_PATTERN, "End time must use HH:mm format"],
      validate: {
        validator: function (value: string): boolean {
          // `this` is the slot document being validated.
          return value > (this as unknown as ISlot).startTime;
        },
        message: "End time must be after start time",
      },
    },
    price: {
      type: Number,
      required: [true, "Price is required"],
      min: [0, "Price cannot be negative"],
    },
    status: {
      type: String,
      enum: {
        values: SLOT_STATUSES,
        message: "Status must be available, booked or blocked",
      },
      default: "available",
    },
  },
  { timestamps: true },
);

// A turf cannot have two slots starting at the same time on the same day.
slotSchema.index({ turf: 1, date: 1, startTime: 1 }, { unique: true });

// Common lookup: "open slots for a turf on a given day".
slotSchema.index({ turf: 1, date: 1, status: 1 });

export const Slot = model<ISlot>("Slot", slotSchema);
