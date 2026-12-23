import { z } from "zod";
import {
  SLOT_EDITABLE_STATUSES,
  SLOT_STATUS_FILTERS,
  TIME_PATTERN,
} from "../../constants/booking.js";
import {
  DATE_ONLY_PATTERN,
  parseDateOnly,
} from "../../utils/bookingTime.js";
import { MAX_TURF_PRICE } from "../turfs/turf.validation.js";

export const DEFAULT_SLOT_PAGE_SIZE = 50;
export const MAX_SLOT_PAGE_SIZE = 100;

function objectIdField(message: string) {
  return z
    .string()
    .trim()
    .regex(/^[0-9a-fA-F]{24}$/, message);
}

const dateField = z
  .string()
  .trim()
  .regex(DATE_ONLY_PATTERN, "Date must use YYYY-MM-DD format")
  .refine((value) => parseDateOnly(value) !== null, "Date is not a valid calendar date");

const startTimeField = z
  .string()
  .trim()
  .regex(TIME_PATTERN, "Start time must use HH:mm (24-hour) format");

const endTimeField = z
  .string()
  .trim()
  .regex(TIME_PATTERN, "End time must use HH:mm (24-hour) format");

const priceField = z
  .number({ error: "Price must be a number" })
  .min(0, "Price cannot be negative")
  .max(MAX_TURF_PRICE, `Price must be at most ${MAX_TURF_PRICE}`);

const editableStatusField = z.enum(SLOT_EDITABLE_STATUSES, {
  error: `status must be one of: ${SLOT_EDITABLE_STATUSES.join(", ")}`,
});

const validTimeRange = (data: { startTime?: string; endTime?: string }) =>
  data.startTime === undefined ||
  data.endTime === undefined ||
  data.endTime > data.startTime;

const TIME_RANGE_MESSAGE = {
  message: "End time must be after start time",
  path: ["endTime"],
};

/**
 * POST /api/slots accepts only slot fields. `turfId` identifies the venue
 * (ownership is checked in the service); unknown keys such as `ownerId` are
 * rejected. When `price` is omitted the turf's hourly price is used.
 */
export const createSlotSchema = z
  .strictObject({
    turfId: objectIdField("Invalid turf ID"),
    date: dateField,
    startTime: startTimeField,
    endTime: endTimeField,
    price: priceField.optional(),
    status: editableStatusField.default("available"),
  })
  .refine(validTimeRange, TIME_RANGE_MESSAGE);

/** PATCH /api/slots/:id accepts a non-empty subset of editable fields. */
export const updateSlotSchema = z
  .strictObject({
    date: dateField.optional(),
    startTime: startTimeField.optional(),
    endTime: endTimeField.optional(),
    price: priceField.optional(),
    status: editableStatusField.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required to update",
  })
  .refine(validTimeRange, TIME_RANGE_MESSAGE);

export const slotIdParamsSchema = z.strictObject({
  id: objectIdField("Invalid slot ID"),
});

/** GET /api/turfs/:id/slots?date=YYYY-MM-DD — date is required. */
export const publicTurfSlotsQuerySchema = z.strictObject({
  date: dateField,
});

// ---------------------------------------------------------------------------
// Management list query parameters
// ---------------------------------------------------------------------------

function emptyToUndefined(value: unknown): unknown {
  return typeof value === "string" && value.trim() === "" ? undefined : value;
}

function queryInteger(
  label: string,
  defaultValue: number,
  minimum: number,
  maximum: number,
) {
  return z.preprocess(
    emptyToUndefined,
    z
      .string({ error: `${label} must be a number` })
      .trim()
      .regex(/^-?\d+(?:\.\d+)?$/, `${label} must be a number`)
      .transform(Number)
      .pipe(
        z
          .number()
          .int(`${label} must be a whole number`)
          .min(minimum, `${label} must be at least ${minimum}`)
          .max(maximum, `${label} must be at most ${maximum}`),
      )
      .optional()
      .default(defaultValue),
  );
}

export const manageSlotListQuerySchema = z.strictObject({
  turfId: z.preprocess(
    emptyToUndefined,
    objectIdField("Invalid turf ID").optional(),
  ),
  date: z.preprocess(emptyToUndefined, dateField.optional()),
  status: z.preprocess(
    emptyToUndefined,
    z
      .enum(SLOT_STATUS_FILTERS, {
        error: `status must be one of: ${SLOT_STATUS_FILTERS.join(", ")}`,
      })
      .default("all"),
  ),
  page: queryInteger("page", 1, 1, 100_000),
  limit: queryInteger("limit", DEFAULT_SLOT_PAGE_SIZE, 1, MAX_SLOT_PAGE_SIZE),
});

export type CreateSlotInput = z.output<typeof createSlotSchema>;
export type UpdateSlotInput = z.output<typeof updateSlotSchema>;
export type ManageSlotListQuery = z.output<typeof manageSlotListQuerySchema>;
