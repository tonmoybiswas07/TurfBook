import { Schema, model, type HydratedDocument, type Types } from "mongoose";
import { SPORTS, type Sport } from "../constants/turf.js";
import { TIME_PATTERN } from "../constants/booking.js";

export interface ITurfAddress {
  line: string;
  city: string;
  state?: string;
  pincode?: string;
}

export interface ITurf {
  /** The turf owner (a User with role "owner"). */
  owner: Types.ObjectId;
  name: string;
  description?: string;
  address: ITurfAddress;
  sports: Sport[];
  pricePerHour: number;
  /** Daily opening time in HH:mm (24-hour) format. */
  openTime: string;
  /** Daily closing time in HH:mm (24-hour) format. Must be after openTime. */
  closeTime: string;
  amenities: string[];
  images: string[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export type TurfDocument = HydratedDocument<ITurf>;

const addressSchema = new Schema<ITurfAddress>(
  {
    line: {
      type: String,
      required: [true, "Address line is required"],
      trim: true,
      maxlength: [200, "Address line must be at most 200 characters"],
    },
    city: {
      type: String,
      required: [true, "City is required"],
      trim: true,
      maxlength: [80, "City must be at most 80 characters"],
    },
    state: { type: String, trim: true, maxlength: 80 },
    pincode: { type: String, trim: true, maxlength: 12 },
  },
  { _id: false },
);

const turfSchema = new Schema<ITurf>(
  {
    owner: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Owner is required"],
      index: true,
    },
    name: {
      type: String,
      required: [true, "Turf name is required"],
      trim: true,
      minlength: [2, "Turf name must be at least 2 characters"],
      maxlength: [120, "Turf name must be at most 120 characters"],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, "Description must be at most 1000 characters"],
    },
    address: {
      type: addressSchema,
      required: [true, "Address is required"],
    },
    sports: {
      type: [
        {
          type: String,
          enum: {
            values: SPORTS,
            message: "{VALUE} is not a supported sport",
          },
        },
      ],
      required: [true, "At least one sport is required"],
      validate: {
        validator: (value: Sport[]) => value.length > 0,
        message: "At least one sport is required",
      },
    },
    pricePerHour: {
      type: Number,
      required: [true, "Price per hour is required"],
      min: [0, "Price cannot be negative"],
    },
    openTime: {
      type: String,
      required: [true, "Opening time is required"],
      default: "06:00",
      match: [TIME_PATTERN, "Opening time must use HH:mm format"],
    },
    closeTime: {
      type: String,
      required: [true, "Closing time is required"],
      default: "23:00",
      match: [TIME_PATTERN, "Closing time must use HH:mm format"],
      validate: {
        validator: function (value: string): boolean {
          // `this` is the turf document being validated.
          return value > (this as unknown as ITurf).openTime;
        },
        message: "Closing time must be after opening time",
      },
    },
    amenities: { type: [String], default: [] },
    images: { type: [String], default: [] },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

// Common lookup: "active turfs in a city that support a given sport".
turfSchema.index({ "address.city": 1, sports: 1 });
turfSchema.index({ owner: 1, isActive: 1 });

export const Turf = model<ITurf>("Turf", turfSchema);
