import { z } from "zod";
import { BOOKING_STATUS_FILTERS } from "../../constants/booking.js";

export const DEFAULT_BOOKING_PAGE_SIZE = 10;
export const MAX_BOOKING_PAGE_SIZE = 50;

function objectIdField(message: string) {
  return z
    .string()
    .trim()
    .regex(/^[0-9a-fA-F]{24}$/, message);
}

/**
 * POST /api/bookings accepts ONLY the slot id. Price, user, owner and status
 * are always calculated/assigned on the server; any attempt to send them is
 * rejected by `strictObject`.
 */
export const createBookingSchema = z.strictObject({
  slotId: objectIdField("Invalid slot ID"),
});

export const bookingIdParamsSchema = z.strictObject({
  id: objectIdField("Invalid booking ID"),
});

// ---------------------------------------------------------------------------
// List query parameters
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

const statusQueryField = z.preprocess(
  emptyToUndefined,
  z
    .enum(BOOKING_STATUS_FILTERS, {
      error: `status must be one of: ${BOOKING_STATUS_FILTERS.join(", ")}`,
    })
    .default("all"),
);

const sharedListQueryFields = {
  status: statusQueryField,
  page: queryInteger("page", 1, 1, 100_000),
  limit: queryInteger("limit", DEFAULT_BOOKING_PAGE_SIZE, 1, MAX_BOOKING_PAGE_SIZE),
};

/** GET /api/bookings — the logged-in player's own bookings. */
export const bookingListQuerySchema = z.strictObject(sharedListQueryFields);

/** GET /api/bookings/manage — owners (own turfs) and admins (all bookings). */
export const manageBookingListQuerySchema = z.strictObject({
  ...sharedListQueryFields,
  turfId: z.preprocess(
    emptyToUndefined,
    objectIdField("Invalid turf ID").optional(),
  ),
});

export type CreateBookingInput = z.output<typeof createBookingSchema>;
export type BookingListQuery = z.output<typeof bookingListQuerySchema>;
export type ManageBookingListQuery = z.output<
  typeof manageBookingListQuerySchema
>;
