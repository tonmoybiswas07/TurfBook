import { Types } from "mongoose";
import type { Sport } from "../constants/turf.js";
import type { ITurfAddress, TurfDocument } from "../models/Turf.js";

/** Owner details that are safe to show on public and management pages. */
export interface PublicTurfOwner {
  id: string;
  name: string;
}

/**
 * The turf shape sent to clients. Only these fields are ever returned, so
 * internal Mongoose fields (such as `__v`) never leak.
 */
export interface PublicTurf {
  id: string;
  owner: PublicTurfOwner;
  name: string;
  description: string;
  address: ITurfAddress;
  sports: Sport[];
  pricePerHour: number;
  openTime: string;
  closeTime: string;
  amenities: string[];
  images: string[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

interface PopulatedOwner {
  _id: Types.ObjectId;
  name: string;
}

function isPopulatedOwner(owner: unknown): owner is PopulatedOwner {
  return (
    typeof owner === "object" &&
    owner !== null &&
    !(owner instanceof Types.ObjectId) &&
    "name" in owner
  );
}

/** The owner's id, whether the owner field is populated or still an ObjectId. */
export function getTurfOwnerId(turf: TurfDocument): string {
  const owner = turf.owner as unknown as Types.ObjectId | PopulatedOwner | null;

  if (isPopulatedOwner(owner)) return owner._id.toString();
  if (owner instanceof Types.ObjectId) return owner.toString();
  return "";
}

/** Maps a (optionally owner-populated) turf document to a safe public shape. */
export function toPublicTurf(turf: TurfDocument): PublicTurf {
  const owner = turf.owner as unknown as Types.ObjectId | PopulatedOwner | null;

  const publicOwner: PublicTurfOwner = isPopulatedOwner(owner)
    ? { id: owner._id.toString(), name: owner.name }
    : { id: getTurfOwnerId(turf), name: "Unknown owner" };

  // Optional address parts are omitted when empty rather than sent as null.
  const address: ITurfAddress = {
    line: turf.address.line,
    city: turf.address.city,
  };
  if (turf.address.state) address.state = turf.address.state;
  if (turf.address.pincode) address.pincode = turf.address.pincode;

  return {
    id: turf._id.toString(),
    owner: publicOwner,
    name: turf.name,
    description: turf.description ?? "",
    address,
    sports: turf.sports,
    pricePerHour: turf.pricePerHour,
    openTime: turf.openTime,
    closeTime: turf.closeTime,
    amenities: turf.amenities ?? [],
    images: turf.images ?? [],
    isActive: turf.isActive,
    createdAt: turf.createdAt,
    updatedAt: turf.updatedAt,
  };
}
