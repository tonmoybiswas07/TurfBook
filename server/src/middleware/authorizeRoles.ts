import type { NextFunction, Request, RequestHandler, Response } from "express";
import type { UserRole } from "../constants/user.js";
import { AppError } from "../utils/AppError.js";

/**
 * Allows the request only when the logged-in user has one of the given roles.
 * Must run after `verifyToken` and `checkBlocked`.
 *
 * Example: router.get("/admin", verifyToken, checkBlocked, authorizeRoles("admin"), handler)
 */
export function authorizeRoles(...allowedRoles: UserRole[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      throw new AppError(401, "You are not logged in. Please log in to continue.");
    }

    if (!allowedRoles.includes(req.user.role)) {
      throw new AppError(
        403,
        "You do not have permission to access this resource.",
      );
    }

    next();
  };
}
