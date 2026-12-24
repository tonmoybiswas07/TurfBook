import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError.js";
import {
  changeUserRole,
  changeUserStatus,
  getUserDetails,
  listUsers,
} from "./user.service.js";
import type {
  UpdateUserStatusInput,
  UpdateUserRoleInput,
  UserListQuery,
} from "./user.validation.js";

/** Route params after `validateRequest` has checked the id format. */
interface UserIdParams {
  id: string;
}

/** The logged-in user attached by `verifyToken`. */
function requireUser(req: Request) {
  if (!req.user) {
    throw new AppError(401, "You are not logged in. Please log in to continue.");
  }
  return req.user;
}

/** GET /api/users/manage — every account, searchable and filterable. */
export async function listUsersHandler(req: Request, res: Response): Promise<void> {
  const query = res.locals.query as UserListQuery;
  const result = await listUsers(query);

  res.status(200).json({
    success: true,
    message: "Users fetched successfully",
    data: result,
  });
}

/** GET /api/users/manage/:id — one account's safe profile. */
export async function getUserHandler(req: Request, res: Response): Promise<void> {
  const { id } = req.params as unknown as UserIdParams;
  const user = await getUserDetails(id);

  res.status(200).json({
    success: true,
    message: "User fetched successfully",
    data: { user },
  });
}

/** PATCH /api/users/manage/:id/role — change a user's role (admin only). */
export async function updateUserRoleHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const actor = requireUser(req);
  const { id } = req.params as unknown as UserIdParams;
  const { role } = req.body as UpdateUserRoleInput;
  const user = await changeUserRole(id, role, actor);

  res.status(200).json({
    success: true,
    message: `Role updated to ${role}`,
    data: { user },
  });
}

/** PATCH /api/users/manage/:id/status — block or unblock an account. */
export async function updateUserStatusHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const actor = requireUser(req);
  const { id } = req.params as unknown as UserIdParams;
  const { status } = req.body as UpdateUserStatusInput;
  const user = await changeUserStatus(id, status, actor);

  res.status(200).json({
    success: true,
    message: `Account ${status === "blocked" ? "blocked" : "unblocked"}`,
    data: { user },
  });
}
