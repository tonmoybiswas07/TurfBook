/**
 * Create/edit form helpers for turfs.
 *
 * The UI uses simple strings (and one textarea per list) so the form is easy
 * to build with plain inputs. These helpers convert those strings to the exact
 * payload the API expects and validate them with the same rules as the server.
 */
import type { FieldError } from "@/lib/api";
import {
  isSport,
  isValidPriceText,
  MAX_ADDRESS_LINE_LENGTH,
  MAX_CITY_LENGTH,
  MAX_PINCODE_LENGTH,
  MAX_STATE_LENGTH,
  MAX_TURF_AMENITIES,
  MAX_TURF_AMENITY_LENGTH,
  MAX_TURF_DESCRIPTION_LENGTH,
  MAX_TURF_IMAGE_URL_LENGTH,
  MAX_TURF_IMAGES,
  MAX_TURF_NAME_LENGTH,
  MAX_TURF_PRICE,
  MIN_TURF_NAME_LENGTH,
  SPORTS,
  TURF_TIME_PATTERN,
  type Sport,
  type Turf,
  type TurfAddress,
  type TurfPayload,
} from "@/lib/turfs";

export interface TurfFormValues {
  name: string;
  description: string;
  addressLine: string;
  city: string;
  state: string;
  pincode: string;
  sports: Sport[];
  pricePerHour: string;
  openTime: string;
  closeTime: string;
  /** One amenity per line. */
  amenities: string;
  /** One image URL per line. */
  images: string;
  isActive: boolean;
}

/** Defaults for a brand-new listing (matches the server's defaults). */
export function createEmptyTurfFormValues(): TurfFormValues {
  return {
    name: "",
    description: "",
    addressLine: "",
    city: "",
    state: "",
    pincode: "",
    sports: [],
    pricePerHour: "",
    openTime: "06:00",
    closeTime: "23:00",
    amenities: "",
    images: "",
    isActive: true,
  };
}

/** Converts an existing turf from the API into editable form strings. */
export function turfToFormValues(turf: Turf): TurfFormValues {
  return {
    name: turf.name,
    description: turf.description ?? "",
    addressLine: turf.address.line,
    city: turf.address.city,
    state: turf.address.state ?? "",
    pincode: turf.address.pincode ?? "",
    sports: (turf.sports ?? []).filter(isSport),
    pricePerHour: String(turf.pricePerHour),
    openTime: turf.openTime,
    closeTime: turf.closeTime,
    amenities: (turf.amenities ?? []).join("\n"),
    images: (turf.images ?? []).join("\n"),
    isActive: turf.isActive,
  };
}

/** Splits a textarea into trimmed, non-empty lines. */
export function parseLines(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Validates the form with the same limits as the API.
 * Returns errors keyed by form field name; an empty object means valid.
 */
export function validateTurfForm(
  values: TurfFormValues,
): Record<string, string> {
  const errors: Record<string, string> = {};

  const name = values.name.trim();
  if (name.length < MIN_TURF_NAME_LENGTH) {
    errors.name = `Turf name must be at least ${MIN_TURF_NAME_LENGTH} characters.`;
  } else if (name.length > MAX_TURF_NAME_LENGTH) {
    errors.name = `Turf name must be at most ${MAX_TURF_NAME_LENGTH} characters.`;
  }

  if (values.description.trim().length > MAX_TURF_DESCRIPTION_LENGTH) {
    errors.description = `Description must be at most ${MAX_TURF_DESCRIPTION_LENGTH} characters.`;
  }

  const addressLine = values.addressLine.trim();
  if (!addressLine) {
    errors.addressLine = "Address line is required.";
  } else if (addressLine.length > MAX_ADDRESS_LINE_LENGTH) {
    errors.addressLine = `Address line must be at most ${MAX_ADDRESS_LINE_LENGTH} characters.`;
  }

  const city = values.city.trim();
  if (!city) {
    errors.city = "City is required.";
  } else if (city.length > MAX_CITY_LENGTH) {
    errors.city = `City must be at most ${MAX_CITY_LENGTH} characters.`;
  }

  if (values.state.trim().length > MAX_STATE_LENGTH) {
    errors.state = `State must be at most ${MAX_STATE_LENGTH} characters.`;
  }

  if (values.pincode.trim().length > MAX_PINCODE_LENGTH) {
    errors.pincode = `Pincode must be at most ${MAX_PINCODE_LENGTH} characters.`;
  }

  if (values.sports.length === 0) {
    errors.sports = "Select at least one sport.";
  } else if (
    new Set(values.sports).size !== values.sports.length ||
    values.sports.some((sport) => !(SPORTS as readonly string[]).includes(sport))
  ) {
    errors.sports = "Choose from the supported sports without duplicates.";
  }

  const priceText = values.pricePerHour.trim();
  if (!priceText) {
    errors.pricePerHour = "Price per hour is required.";
  } else if (!isValidPriceText(priceText)) {
    errors.pricePerHour = `Enter a price between 0 and ${MAX_TURF_PRICE.toLocaleString("en-IN")}.`;
  }

  if (!values.openTime) {
    errors.openTime = "Opening time is required.";
  } else if (!TURF_TIME_PATTERN.test(values.openTime)) {
    errors.openTime = "Opening time must use HH:mm (24-hour) format.";
  }

  if (!values.closeTime) {
    errors.closeTime = "Closing time is required.";
  } else if (!TURF_TIME_PATTERN.test(values.closeTime)) {
    errors.closeTime = "Closing time must use HH:mm (24-hour) format.";
  } else if (!errors.openTime && values.closeTime <= values.openTime) {
    errors.closeTime = "Closing time must be after opening time.";
  }

  const amenities = parseLines(values.amenities);
  if (amenities.length > MAX_TURF_AMENITIES) {
    errors.amenities = `At most ${MAX_TURF_AMENITIES} amenities are allowed.`;
  } else if (amenities.some((item) => item.length > MAX_TURF_AMENITY_LENGTH)) {
    errors.amenities = `Each amenity must be at most ${MAX_TURF_AMENITY_LENGTH} characters.`;
  }

  const images = parseLines(values.images);
  if (images.length > MAX_TURF_IMAGES) {
    errors.images = `At most ${MAX_TURF_IMAGES} images are allowed.`;
  } else if (images.some((url) => url.length > MAX_TURF_IMAGE_URL_LENGTH)) {
    errors.images = `Each image URL must be at most ${MAX_TURF_IMAGE_URL_LENGTH} characters.`;
  } else if (images.some((url) => !isValidHttpUrl(url))) {
    errors.images = "Each image URL must be a valid http:// or https:// address.";
  }

  return errors;
}

/**
 * Converts form values into the API payload. The address is always sent as a
 * whole object so clearing an optional state/pincode actually removes it on
 * PATCH, and `description: ""` clears an existing description.
 */
export function buildTurfPayload(values: TurfFormValues): TurfPayload {
  const address: TurfAddress = {
    line: values.addressLine.trim(),
    city: values.city.trim(),
  };
  const state = values.state.trim();
  const pincode = values.pincode.trim();
  if (state) address.state = state;
  if (pincode) address.pincode = pincode;

  return {
    name: values.name.trim(),
    description: values.description.trim(),
    address,
    sports: [...values.sports],
    pricePerHour: Number(values.pricePerHour.trim()),
    openTime: values.openTime,
    closeTime: values.closeTime,
    amenities: parseLines(values.amenities),
    images: parseLines(values.images),
    isActive: values.isActive,
  };
}

/**
 * Maps API validation error paths (`address.city`, `images.0`, ...) to the
 * form field names used by TurfForm.
 */
export function mapTurfApiErrors(
  errors: FieldError[],
): Record<string, string> {
  const mapped: Record<string, string> = {};

  for (const error of errors) {
    let key = error.field;

    if (error.field === "address") {
      key = "addressLine";
    } else if (error.field.startsWith("address.")) {
      const part = error.field.slice("address.".length);
      if (part === "line") key = "addressLine";
      else if (part === "city") key = "city";
      else if (part === "state") key = "state";
      else if (part === "pincode") key = "pincode";
      else key = "addressLine";
    } else if (error.field.startsWith("sports")) {
      key = "sports";
    } else if (error.field.startsWith("amenities")) {
      key = "amenities";
    } else if (error.field.startsWith("images")) {
      key = "images";
    }

    if (!mapped[key]) mapped[key] = error.message;
  }

  return mapped;
}
