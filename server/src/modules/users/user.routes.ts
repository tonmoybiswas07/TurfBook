import { Router, type RequestHandler } from "express";
import { authorizeRoles } from "../../middleware/authorizeRoles.js";
import { checkBlocked } from "../../middleware/checkBlocked.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import { verifyToken } from "../../middleware/verifyToken.js";
import {
  getUserHandler,
  listUsersHandler,
  updateUserRoleHandler,
  updateUserStatusHandler,
} from "./user.controller.js";
import {
  updateUserRoleSchema,
  updateUserStatusSchema,
  userIdParamsSchema,
  userListQuerySchema,
} from "./user.validation.js";

export const userRouter = Router();

/**
 * User management is admin-only: a valid session, an active account and the
 * admin role (read fresh from MongoDB on every request). Players and owners
 * get 403 before any handler or query runs.
 */
const adminOnly: RequestHandler[] = [
  verifyToken,
  checkBlocked,
  authorizeRoles("admin"),
];

// GET /api/users/manage — server-side search, role/status filters, pagination.
userRouter.get(
  "/manage",
  ...adminOnly,
  validateRequest({ query: userListQuerySchema }),
  listUsersHandler,
);

// GET /api/users/manage/:id — one account's safe profile and counters.
userRouter.get(
  "/manage/:id",
  ...adminOnly,
  validateRequest({ params: userIdParamsSchema }),
  getUserHandler,
);

// PATCH /api/users/manage/:id/role — change a role (never your own).
userRouter.patch(
  "/manage/:id/role",
  ...adminOnly,
  validateRequest({ params: userIdParamsSchema, body: updateUserRoleSchema }),
  updateUserRoleHandler,
);

// PATCH /api/users/manage/:id/status — block or unblock (never yourself).
userRouter.patch(
  "/manage/:id/status",
  ...adminOnly,
  validateRequest({ params: userIdParamsSchema, body: updateUserStatusSchema }),
  updateUserStatusHandler,
);
