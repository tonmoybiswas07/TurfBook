import { z } from "zod";
import { PAYMENT_STATUSES } from "../../constants/booking.js";

export const DEFAULT_PAYMENT_PAGE_SIZE = 10;
export const MAX_PAYMENT_PAGE_SIZE = 50;

function objectIdField(message: string) {
  return z
    .string()
    .trim()
    .regex(/^[0-9a-fA-F]{24}$/, message);
}

/**
 * POST /api/payments/checkout accepts ONLY the booking id. The amount,
 * currency and user always come from the server-side booking record; any
 * attempt to send them is rejected by `strictObject`.
 */
export const createCheckoutSchema = z.strictObject({
  bookingId: objectIdField("Invalid booking ID"),
});

export const paymentIdParamsSchema = z.strictObject({
  id: objectIdField("Invalid payment ID"),
});

export const bookingPaymentParamsSchema = z.strictObject({
  bookingId: objectIdField("Invalid booking ID"),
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
    .enum(["all", ...PAYMENT_STATUSES], {
      error: `status must be one of: all, ${PAYMENT_STATUSES.join(", ")}`,
    })
    .default("all"),
);

/** GET /api/payments and GET /api/payments/manage — status + pagination. */
export const paymentListQuerySchema = z.strictObject({
  status: statusQueryField,
  page: queryInteger("page", 1, 1, 100_000),
  limit: queryInteger("limit", DEFAULT_PAYMENT_PAGE_SIZE, 1, MAX_PAYMENT_PAGE_SIZE),
});

export type CreateCheckoutInput = z.output<typeof createCheckoutSchema>;
export type PaymentListQuery = z.output<typeof paymentListQuerySchema>;
