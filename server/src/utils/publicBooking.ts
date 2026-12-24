import { Types } from "mongoose";
import type {
  BookingPaymentStatus,
  BookingStatus,
  SlotStatus,
} from "../constants/booking.js";
import type { ITurfAddress } from "../models/Turf.js";
import type { BookingDocument } from "../models/Booking.js";
import { formatDateOnly } from "./bookingTime.js";

export interface PublicBookingUser {
  id: string;
  name: string;
  email: string;
}

export interface PublicBookingTurf {
  id: string;
  name: string;
  address: ITurfAddress;
  images: string[];
  owner: { id: string; name: string };
}

export interface PublicBookingSlot {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  price: number;
  status: SlotStatus;
}

/** Safe booking shape sent to players, turf owners and admins. */
export interface PublicBooking {
  id: string;
  status: BookingStatus;
  totalAmount: number;
  currency: string;
  /** "paid" only after Stripe confirms the payment through a webhook. */
  paymentStatus: BookingPaymentStatus;
  cancelledAt: Date | null;
  user: PublicBookingUser;
  turf: PublicBookingTurf;
  slot: PublicBookingSlot | null;
  createdAt: Date;
  updatedAt: Date;
}

interface PopulatedUser {
  _id: Types.ObjectId;
  name: string;
  email: string;
}

interface PopulatedOwner {
  _id: Types.ObjectId;
  name: string;
}

interface PopulatedTurf {
  _id: Types.ObjectId;
  name: string;
  address: ITurfAddress;
  images?: string[];
  owner: Types.ObjectId | PopulatedOwner | null;
}

interface PopulatedSlot {
  _id: Types.ObjectId;
  date: Date;
  startTime: string;
  endTime: string;
  price: number;
  status: SlotStatus;
}

function isPopulated<T extends object>(
  value: unknown,
  key: keyof T,
): value is T {
  return (
    typeof value === "object" &&
    value !== null &&
    !(value instanceof Types.ObjectId) &&
    key in value
  );
}

function refId(value: unknown): string {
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

/** Maps a booking populated with user, turf (and its owner) and slot. */
export function toPublicBooking(booking: BookingDocument): PublicBooking {
  const rawUser = booking.user as unknown as PopulatedUser | Types.ObjectId;
  const rawTurf = booking.turf as unknown as PopulatedTurf | Types.ObjectId;
  const rawSlot = booking.slot as unknown as PopulatedSlot | Types.ObjectId | null;

  const user: PublicBookingUser = isPopulated<PopulatedUser>(rawUser, "email")
    ? { id: rawUser._id.toString(), name: rawUser.name, email: rawUser.email }
    : { id: refId(rawUser), name: "Unknown player", email: "" };

  let turf: PublicBookingTurf;
  if (
    isPopulated<PopulatedTurf>(rawTurf, "address") &&
    rawTurf.address
  ) {
    const address: ITurfAddress = {
      line: rawTurf.address.line,
      city: rawTurf.address.city,
    };
    if (rawTurf.address.state) address.state = rawTurf.address.state;
    if (rawTurf.address.pincode) address.pincode = rawTurf.address.pincode;

    const owner: { id: string; name: string } = isPopulated<PopulatedOwner>(
      rawTurf.owner,
      "name",
    )
      ? { id: rawTurf.owner._id.toString(), name: rawTurf.owner.name }
      : { id: refId(rawTurf.owner), name: "Unknown owner" };

    turf = {
      id: rawTurf._id.toString(),
      name: rawTurf.name,
      address,
      images: rawTurf.images ?? [],
      owner,
    };
  } else {
    turf = {
      id: refId(rawTurf),
      name: "Unknown turf",
      address: { line: "", city: "" },
      images: [],
      owner: { id: "", name: "Unknown owner" },
    };
  }

  let slot: PublicBookingSlot | null = null;
  if (isPopulated<PopulatedSlot>(rawSlot, "startTime")) {
    slot = {
      id: rawSlot._id.toString(),
      date: formatDateOnly(rawSlot.date),
      startTime: rawSlot.startTime,
      endTime: rawSlot.endTime,
      price: rawSlot.price,
      status: rawSlot.status,
    };
  }

  return {
    id: booking._id.toString(),
    status: booking.status,
    totalAmount: booking.totalAmount,
    currency: booking.currency,
    paymentStatus: booking.paymentStatus ?? "unpaid",
    cancelledAt: booking.cancelledAt ?? null,
    user,
    turf,
    slot,
    createdAt: booking.createdAt,
    updatedAt: booking.updatedAt,
  };
}
