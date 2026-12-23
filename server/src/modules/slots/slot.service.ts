import { Types, type QueryFilter } from "mongoose";
import type { SlotStatusFilter } from "../../constants/booking.js";
import { Booking } from "../../models/Booking.js";
import { Slot, type ISlot, type SlotDocument } from "../../models/Slot.js";
import { Turf, type TurfDocument } from "../../models/Turf.js";
import { AppError } from "../../utils/AppError.js";
import { isPastDateOnly, parseDateOnly } from "../../utils/bookingTime.js";
import { getTurfOwnerId } from "../../utils/publicTurf.js";
import { toPublicSlot, type PublicSlot } from "../../utils/publicSlot.js";
import type { PublicUser } from "../../utils/publicUser.js";
import type {
  CreateSlotInput,
  ManageSlotListQuery,
  UpdateSlotInput,
} from "./slot.validation.js";

export interface SlotListResult {
  slots: PublicSlot[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
}

interface ListQuery extends Omit<ManageSlotListQuery, "page" | "limit"> {
  page: number;
  limit: number;
  status: SlotStatusFilter;
}

/** Only owners and admins may manage slots (defence in depth). */
function assertCanManageSlots(user: PublicUser): void {
  if (user.role !== "owner" && user.role !== "admin") {
    throw new AppError(403, "You do not have permission to manage slots.");
  }
}

/** Admins manage slots for any turf; owners only for their own turfs. */
function assertCanManageTurf(turf: TurfDocument, user: PublicUser): void {
  if (user.role === "admin") return;
  if (user.role === "owner" && getTurfOwnerId(turf) === user.id) return;

  throw new AppError(
    403,
    "You do not have permission to manage slots for this turf.",
  );
}

/** Loads a slot and its (unpopulated) turf, or throws a clear 404. */
async function loadSlotAndTurf(
  slotId: string,
): Promise<{ slot: SlotDocument; turf: TurfDocument }> {
  const slot = await Slot.findById(slotId);
  if (!slot) throw new AppError(404, "Slot not found.");

  const turf = await Turf.findById(slot.turf);
  if (!turf) throw new AppError(404, "Turf not found.");

  return { slot, turf };
}

/** Populates just the turf name needed by the slot DTO. */
async function populateSlot(slot: SlotDocument): Promise<SlotDocument> {
  await slot.populate("turf", "name");
  return slot;
}

/** A slot must finish after it starts and stay inside the turf's open hours. */
function assertValidSlotWindow(
  turf: TurfDocument,
  startTime: string,
  endTime: string,
): void {
  if (endTime <= startTime) {
    throw new AppError(400, "Validation failed", [
      { field: "endTime", message: "End time must be after start time" },
    ]);
  }

  if (startTime < turf.openTime || endTime > turf.closeTime) {
    throw new AppError(
      400,
      `Slots must be within the turf's opening hours (${turf.openTime}–${turf.closeTime}).`,
      [{ field: "startTime", message: "Slot is outside the turf's opening hours" }],
    );
  }
}

/** Rejects a slot whose time range overlaps another slot for the same turf/day. */
async function assertNoOverlap(options: {
  turfId: Types.ObjectId;
  date: Date;
  startTime: string;
  endTime: string;
  excludeSlotId?: Types.ObjectId;
}): Promise<void> {
  const filter: QueryFilter<ISlot> = {
    turf: options.turfId,
    date: options.date,
    // Half-open interval overlap: existing.start < new.end && existing.end > new.start.
    startTime: { $lt: options.endTime },
    endTime: { $gt: options.startTime },
  };

  if (options.excludeSlotId) {
    filter._id = { $ne: options.excludeSlotId };
  }

  const conflict = await Slot.findOne(filter).sort({ startTime: 1 });
  if (!conflict) return;

  const message = `This slot overlaps an existing slot (${conflict.startTime}–${conflict.endTime}).`;
  throw new AppError(409, message, [{ field: "startTime", message }]);
}

/** Converts a duplicate-key index error into a friendly 409. */
function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: number }).code === 11000
  );
}

// ---------------------------------------------------------------------------
// Public browsing
// ---------------------------------------------------------------------------

/**
 * GET /api/turfs/:id/slots?date=YYYY-MM-DD
 * Public visitors only see available slots of an active turf. Past dates
 * simply have no bookable slots.
 */
export async function listPublicTurfSlots(
  turfId: string,
  dateKey: string,
): Promise<{ slots: PublicSlot[] }> {
  const turf = await Turf.findById(turfId);
  if (!turf || !turf.isActive) {
    throw new AppError(404, "Turf not found.");
  }

  const date = parseDateOnly(dateKey);
  if (!date || isPastDateOnly(date)) {
    return { slots: [] };
  }

  const slots = await Slot.find({
    turf: turf._id,
    date,
    status: "available",
  })
    .sort({ startTime: 1, _id: 1 })
    .populate("turf", "name");

  return { slots: slots.map(toPublicSlot) };
}

/** GET /api/slots/:id — public slot details for an active turf. */
export async function getPublicSlot(slotId: string): Promise<PublicSlot> {
  const slot = await Slot.findById(slotId).populate("turf", "name isActive");
  if (!slot) throw new AppError(404, "Slot not found.");

  const turf = slot.turf as unknown as { isActive?: boolean } | null;
  if (!turf || turf.isActive !== true) {
    // Do not reveal slots that belong to a hidden or removed turf.
    throw new AppError(404, "Slot not found.");
  }

  return toPublicSlot(slot as unknown as SlotDocument);
}

// ---------------------------------------------------------------------------
// Owner / admin management
// ---------------------------------------------------------------------------

/**
 * GET /api/slots/manage — owners see slots for their own turfs, admins see
 * all slots. Optional filters: turfId, date and status.
 */
export async function listManagedSlots(
  query: ListQuery,
  user: PublicUser,
): Promise<SlotListResult> {
  assertCanManageSlots(user);

  const filter: QueryFilter<ISlot> = {};

  if (query.turfId) {
    const turf = await Turf.findById(query.turfId);
    if (!turf) throw new AppError(404, "Turf not found.");
    assertCanManageTurf(turf, user);
    filter.turf = turf._id;
  } else if (user.role === "owner") {
    const ownedTurfIds = await Turf.find({ owner: user.id }).distinct("_id");
    filter.turf = { $in: ownedTurfIds };
  }

  if (query.date) {
    filter.date = parseDateOnly(query.date) ?? undefined;
  }
  if (query.status !== "all") {
    filter.status = query.status;
  }

  const skip = (query.page - 1) * query.limit;
  const [slots, total] = await Promise.all([
    Slot.find(filter)
      .sort({ date: 1, startTime: 1, _id: 1 })
      .skip(skip)
      .limit(query.limit)
      .populate("turf", "name"),
    Slot.countDocuments(filter),
  ]);

  const totalPages = Math.ceil(total / query.limit);

  return {
    slots: slots.map(toPublicSlot),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages,
      hasNextPage: query.page < totalPages,
      hasPrevPage: query.page > 1,
    },
  };
}

/** GET /api/slots/manage/:id — read one slot for editing. */
export async function getManagedSlot(
  slotId: string,
  user: PublicUser,
): Promise<PublicSlot> {
  assertCanManageSlots(user);

  const { slot, turf } = await loadSlotAndTurf(slotId);
  assertCanManageTurf(turf, user);

  return toPublicSlot(await populateSlot(slot));
}

/**
 * POST /api/slots — creates an hourly slot for a turf.
 * Price defaults to the turf's hourly price when omitted.
 */
export async function createSlot(
  input: CreateSlotInput,
  user: PublicUser,
): Promise<PublicSlot> {
  assertCanManageSlots(user);

  const turf = await Turf.findById(input.turfId);
  if (!turf) throw new AppError(404, "Turf not found.");
  assertCanManageTurf(turf, user);

  const date = parseDateOnly(input.date);
  if (!date) {
    throw new AppError(400, "Validation failed", [
      { field: "date", message: "Date is not a valid calendar date" },
    ]);
  }

  if (isPastDateOnly(date)) {
    throw new AppError(400, "Validation failed", [
      { field: "date", message: "Slots cannot be created for past dates" },
    ]);
  }

  assertValidSlotWindow(turf, input.startTime, input.endTime);
  await assertNoOverlap({
    turfId: turf._id,
    date,
    startTime: input.startTime,
    endTime: input.endTime,
  });

  let slot: SlotDocument;
  try {
    slot = await Slot.create({
      turf: turf._id,
      date,
      startTime: input.startTime,
      endTime: input.endTime,
      price: input.price ?? turf.pricePerHour,
      status: input.status,
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new AppError(
        409,
        `A slot already starts at ${input.startTime} on this date for this turf.`,
        [{ field: "startTime", message: "A slot with this start time already exists" }],
      );
    }
    throw error;
  }

  return toPublicSlot(await populateSlot(slot));
}

/**
 * PATCH /api/slots/:id — updates an available or blocked slot.
 * Booked slots are locked so a confirmed reservation can never silently move.
 */
export async function updateSlot(
  slotId: string,
  input: UpdateSlotInput,
  user: PublicUser,
): Promise<PublicSlot> {
  assertCanManageSlots(user);

  const { slot, turf } = await loadSlotAndTurf(slotId);
  assertCanManageTurf(turf, user);

  const hasActiveBooking = await Booking.exists({
    slot: slot._id,
    status: { $in: ["pending", "approved"] },
  });

  if (slot.status === "booked" || hasActiveBooking) {
    throw new AppError(
      409,
      "This slot is booked and can't be changed. Manage the booking instead.",
    );
  }

  const nextDate = input.date ? parseDateOnly(input.date) : slot.date;
  if (!nextDate) {
    throw new AppError(400, "Validation failed", [
      { field: "date", message: "Date is not a valid calendar date" },
    ]);
  }

  // A slot may be blocked or repriced after its day has passed, but its date
  // cannot be moved into the past.
  if (input.date && isPastDateOnly(nextDate)) {
    throw new AppError(400, "Validation failed", [
      { field: "date", message: "Slot date cannot be in the past" },
    ]);
  }

  const nextStartTime = input.startTime ?? slot.startTime;
  const nextEndTime = input.endTime ?? slot.endTime;
  assertValidSlotWindow(turf, nextStartTime, nextEndTime);

  const timingChanged =
    input.date !== undefined ||
    input.startTime !== undefined ||
    input.endTime !== undefined;

  if (timingChanged) {
    await assertNoOverlap({
      turfId: turf._id,
      date: nextDate,
      startTime: nextStartTime,
      endTime: nextEndTime,
      excludeSlotId: slot._id,
    });
  }

  if (input.date !== undefined) slot.date = nextDate;
  if (input.startTime !== undefined) slot.startTime = input.startTime;
  if (input.endTime !== undefined) slot.endTime = input.endTime;
  if (input.price !== undefined) slot.price = input.price;
  if (input.status !== undefined) slot.status = input.status;

  try {
    await slot.save();
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new AppError(
        409,
        `A slot already starts at ${nextStartTime} on this date for this turf.`,
        [{ field: "startTime", message: "A slot with this start time already exists" }],
      );
    }
    throw error;
  }

  return toPublicSlot(await populateSlot(slot));
}

/**
 * DELETE /api/slots/:id — removes an unbooked slot. Slots referenced by any
 * booking are kept so booking history stays intact (block them instead).
 */
export async function deleteSlot(slotId: string, user: PublicUser): Promise<void> {
  assertCanManageSlots(user);

  const { slot, turf } = await loadSlotAndTurf(slotId);
  assertCanManageTurf(turf, user);

  const booking = await Booking.findOne({ slot: slot._id }).select("status");
  if (booking) {
    const active = booking.status === "pending" || booking.status === "approved";
    throw new AppError(
      409,
      active
        ? "This slot has an active booking. Reject or cancel the booking before deleting the slot."
        : "This slot has booking history and can't be deleted. Block it instead.",
    );
  }

  if (slot.status === "booked") {
    throw new AppError(
      409,
      "This slot is marked as booked and can't be deleted.",
    );
  }

  await slot.deleteOne();
}
