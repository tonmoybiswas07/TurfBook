import { z } from "zod";
import { TIME_PATTERN } from "../../constants/booking.js";
import {
  SPORTS,
  TURF_SORT_OPTIONS,
  TURF_STATUS_FILTERS,
} from "../../constants/turf.js";
import { DATE_ONLY_PATTERN, parseDateOnly } from "../../utils/bookingTime.js";

export const MAX_TURF_PRICE = 1_000_000;
export const MAX_TURF_AMENITIES = 30;
export const MAX_TURF_IMAGES = 10;
export const DEFAULT_TURF_PAGE_SIZE = 12;
export const MAX_TURF_PAGE_SIZE = 50;

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid turf ID");

const nameField = z
  .string()
  .trim()
  .min(2, "Turf name must be at least 2 characters")
  .max(120, "Turf name must be at most 120 characters");

const descriptionField = z
  .string()
  .trim()
  .max(1000, "Description must be at most 1000 characters")
  .optional();

const addressField = z.strictObject({
  line: z
    .string()
    .trim()
    .min(1, "Address line is required")
    .max(200, "Address line must be at most 200 characters"),
  city: z
    .string()
    .trim()
    .min(1, "City is required")
    .max(80, "City must be at most 80 characters"),
  state: z.string().trim().max(80, "State must be at most 80 characters").optional(),
  pincode: z
    .string()
    .trim()
    .max(12, "Pincode must be at most 12 characters")
    .optional(),
});

const sportsField = z
  .array(z.enum(SPORTS))
  .min(1, "Select at least one sport")
  .max(SPORTS.length, "Too many sports selected")
  .refine((sports) => new Set(sports).size === sports.length, {
    message: "Each sport can only be selected once",
  });

const priceField = z
  .number({ error: "Price per hour must be a number" })
  .min(0, "Price per hour cannot be negative")
  .max(MAX_TURF_PRICE, `Price per hour must be at most ${MAX_TURF_PRICE}`);

const openTimeField = z
  .string()
  .trim()
  .regex(TIME_PATTERN, "Opening time must use HH:mm (24-hour) format");

const closeTimeField = z
  .string()
  .trim()
  .regex(TIME_PATTERN, "Closing time must use HH:mm (24-hour) format");

const amenityField = z
  .string()
  .trim()
  .min(1, "Amenities cannot be empty")
  .max(50, "Each amenity must be at most 50 characters");

const amenitiesField = z
  .array(amenityField)
  .max(MAX_TURF_AMENITIES, `At most ${MAX_TURF_AMENITIES} amenities are allowed`);

const imageUrlField = z
  .string()
  .trim()
  .max(500, "Each image URL must be at most 500 characters")
  .refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === "http:" || url.protocol === "https:";
    } catch {
      return false;
    }
  }, "Image URL must be a valid http:// or https:// address");

const imagesField = z
  .array(imageUrlField)
  .max(MAX_TURF_IMAGES, `At most ${MAX_TURF_IMAGES} images are allowed`);

/**
 * POST /api/turfs accepts ONLY turf fields. `ownerId`, `owner`, `_id` and any
 * other unknown key are rejected by `strictObject`; the owner is always taken
 * from the logged-in session.
 */
export const createTurfSchema = z
  .strictObject({
    name: nameField,
    description: descriptionField,
    address: addressField,
    sports: sportsField,
    pricePerHour: priceField,
    openTime: openTimeField.default("06:00"),
    closeTime: closeTimeField.default("23:00"),
    amenities: amenitiesField.default([]),
    images: imagesField.default([]),
    isActive: z.boolean().default(true),
  })
  .refine((data) => data.closeTime > data.openTime, {
    message: "Closing time must be after opening time",
    path: ["closeTime"],
  });

/**
 * PATCH /api/turfs/:id accepts a non-empty subset of the editable fields.
 * Ownership, addresses and all other rules can never be changed through it.
 */
export const updateTurfSchema = z
  .strictObject({
    name: nameField.optional(),
    description: descriptionField,
    address: addressField.optional(),
    sports: sportsField.optional(),
    pricePerHour: priceField.optional(),
    openTime: openTimeField.optional(),
    closeTime: closeTimeField.optional(),
    amenities: amenitiesField.optional(),
    images: imagesField.optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required to update",
  })
  .refine(
    (data) =>
      data.openTime === undefined ||
      data.closeTime === undefined ||
      data.closeTime > data.openTime,
    {
      message: "Closing time must be after opening time",
      path: ["closeTime"],
    },
  );

export const turfIdParamsSchema = z.strictObject({
  id: objectIdSchema,
});

// ---------------------------------------------------------------------------
// List query parameters (search, filters, sorting, pagination)
// ---------------------------------------------------------------------------

/** Turns `?search=` (empty) into `undefined` so optional/default rules apply. */
function emptyToUndefined(value: unknown): unknown {
  return typeof value === "string" && value.trim() === "" ? undefined : value;
}

function optionalQueryText(label: string, maxLength: number) {
  return z.preprocess(
    emptyToUndefined,
    z
      .string({ error: `${label} must be text` })
      .trim()
      .max(maxLength, `${label} must be at most ${maxLength} characters`)
      .optional(),
  );
}

function optionalQueryNumber(label: string) {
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
          .min(0, `${label} cannot be negative`)
          .max(MAX_TURF_PRICE, `${label} must be at most ${MAX_TURF_PRICE}`),
      )
      .optional(),
  );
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

const sharedListQueryFields = {
  search: optionalQueryText("search", 100),
  location: optionalQueryText("location", 80),
  sport: z.preprocess(
    emptyToUndefined,
    z
      .enum(SPORTS, {
        error: `sport must be one of: ${SPORTS.join(", ")}`,
      })
      .optional(),
  ),
  minPrice: optionalQueryNumber("minPrice"),
  maxPrice: optionalQueryNumber("maxPrice"),
  /** Availability filter: only turfs with a bookable slot on this date. */
  availableOn: z.preprocess(
    emptyToUndefined,
    z
      .string({ error: "availableOn must be text" })
      .trim()
      .regex(DATE_ONLY_PATTERN, "availableOn must use YYYY-MM-DD format")
      .refine(
        (value) => parseDateOnly(value) !== null,
        "availableOn is not a valid calendar date",
      )
      .optional(),
  ),
  sort: z.preprocess(
    emptyToUndefined,
    z
      .enum(TURF_SORT_OPTIONS, {
        error: `sort must be one of: ${TURF_SORT_OPTIONS.join(", ")}`,
      })
      .default("newest"),
  ),
  page: queryInteger("page", 1, 1, 100_000),
  limit: queryInteger("limit", DEFAULT_TURF_PAGE_SIZE, 1, MAX_TURF_PAGE_SIZE),
};

function hasValidPriceRange(data: { minPrice?: number; maxPrice?: number }): boolean {
  return (
    data.minPrice === undefined ||
    data.maxPrice === undefined ||
    data.minPrice <= data.maxPrice
  );
}

const PRICE_RANGE_MESSAGE = {
  message: "maxPrice must be greater than or equal to minPrice",
  path: ["maxPrice"],
};

/** Public browsing: fixed to active turfs; `status` is not accepted. */
export const publicTurfListQuerySchema = z
  .strictObject(sharedListQueryFields)
  .refine(hasValidPriceRange, PRICE_RANGE_MESSAGE);

/** Private management lists: owners see their own, admins see all. */
export const manageTurfListQuerySchema = z
  .strictObject({
    ...sharedListQueryFields,
    status: z.preprocess(
      emptyToUndefined,
      z
        .enum(TURF_STATUS_FILTERS, {
          error: `status must be one of: ${TURF_STATUS_FILTERS.join(", ")}`,
        })
        .default("all"),
    ),
  })
  .refine(hasValidPriceRange, PRICE_RANGE_MESSAGE);

export type CreateTurfInput = z.output<typeof createTurfSchema>;
export type UpdateTurfInput = z.output<typeof updateTurfSchema>;
export type PublicTurfListQuery = z.output<typeof publicTurfListQuerySchema>;
export type ManageTurfListQuery = z.output<typeof manageTurfListQuerySchema>;
