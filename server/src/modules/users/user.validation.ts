import { z } from "zod";
import { USER_ROLES, USER_STATUSES } from "../../constants/user.js";

export const DEFAULT_USER_PAGE_SIZE = 10;
export const MAX_USER_PAGE_SIZE = 50;
export const MAX_USER_SEARCH_LENGTH = 100;

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid user ID");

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

/**
 * GET /api/users/manage — admin user list.
 * `strictObject` rejects unknown query parameters, so a typo never silently
 * falls back to a default.
 */
export const userListQuerySchema = z.strictObject({
  search: optionalQueryText("search", MAX_USER_SEARCH_LENGTH),
  role: z.preprocess(
    emptyToUndefined,
    z
      .enum(["all", ...USER_ROLES], {
        error: `role must be one of: all, ${USER_ROLES.join(", ")}`,
      })
      .default("all"),
  ),
  status: z.preprocess(
    emptyToUndefined,
    z
      .enum(["all", ...USER_STATUSES], {
        error: `status must be one of: all, ${USER_STATUSES.join(", ")}`,
      })
      .default("all"),
  ),
  page: queryInteger("page", 1, 1, 100_000),
  limit: queryInteger("limit", DEFAULT_USER_PAGE_SIZE, 1, MAX_USER_PAGE_SIZE),
});

export const userIdParamsSchema = z.strictObject({
  id: objectIdSchema,
});

/** PATCH /api/users/manage/:id/role — only ever carries the new role. */
export const updateUserRoleSchema = z.strictObject({
  role: z.enum(USER_ROLES, {
    error: "role must be player, owner or admin",
  }),
});

/** PATCH /api/users/manage/:id/status — block or unblock an account. */
export const updateUserStatusSchema = z.strictObject({
  status: z.enum(USER_STATUSES, {
    error: "status must be active or blocked",
  }),
});

export type UserListQuery = z.output<typeof userListQuerySchema>;
export type UpdateUserRoleInput = z.output<typeof updateUserRoleSchema>;
export type UpdateUserStatusInput = z.output<typeof updateUserStatusSchema>;
