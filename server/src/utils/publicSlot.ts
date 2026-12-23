import { Types } from "mongoose";
import type { SlotStatus } from "../constants/booking.js";
import type { SlotDocument } from "../models/Slot.js";
import { formatDateOnly } from "./bookingTime.js";

/** Public summary of the turf a slot belongs to. */
export interface PublicSlotTurf {
  id: string;
  name: string;
}

/** Safe slot shape sent to public and management clients. */
export interface PublicSlot {
  id: string;
  turf: PublicSlotTurf;
  /** Calendar day in YYYY-MM-DD format. */
  date: string;
  startTime: string;
  endTime: string;
  price: number;
  status: SlotStatus;
  createdAt: Date;
  updatedAt: Date;
}

interface PopulatedTurf {
  _id: Types.ObjectId;
  name: string;
}

function isPopulatedTurf(turf: unknown): turf is PopulatedTurf {
  return (
    typeof turf === "object" &&
    turf !== null &&
    !(turf instanceof Types.ObjectId) &&
    "name" in turf
  );
}

/** The turf id whether `slot.turf` is populated or still an ObjectId. */
export function getSlotTurfId(slot: SlotDocument): string {
  const turf = slot.turf as unknown as Types.ObjectId | PopulatedTurf | null;
  if (isPopulatedTurf(turf)) return turf._id.toString();
  if (turf instanceof Types.ObjectId) return turf.toString();
  return "";
}

/** Maps a (turf-populated) slot document to a safe public shape. */
export function toPublicSlot(slot: SlotDocument): PublicSlot {
  const turf = slot.turf as unknown as Types.ObjectId | PopulatedTurf | null;

  const publicTurf: PublicSlotTurf = isPopulatedTurf(turf)
    ? { id: turf._id.toString(), name: turf.name }
    : { id: getSlotTurfId(slot), name: "Unknown turf" };

  return {
    id: slot._id.toString(),
    turf: publicTurf,
    date: formatDateOnly(slot.date),
    startTime: slot.startTime,
    endTime: slot.endTime,
    price: slot.price,
    status: slot.status,
    createdAt: slot.createdAt,
    updatedAt: slot.updatedAt,
  };
}
