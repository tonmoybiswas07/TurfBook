import type { NextFunction, Request, Response } from "express";
import { AppError } from "../utils/AppError.js";

/**
 * Blocks requests from users whose status is "blocked".
 * Must run after `verifyToken`, which loads the fresh user from the database.
 */
export function checkBlocked(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (!req.user) {
    throw new AppError(401, "You are not logged in. Please log in to continue.");
  }

  if (req.user.status === "blocked") {
    throw new AppError(
      403,
      "Your account has been blocked. Please contact support.",
    );
  }

  next();
}
