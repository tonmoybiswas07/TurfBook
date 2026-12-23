import type { NextFunction, Request, Response } from "express";
import { isValidObjectId } from "mongoose";
import { User } from "../models/User.js";
import { AppError } from "../utils/AppError.js";
import { AUTH_COOKIE_NAME } from "../utils/cookies.js";
import { verifyAuthToken } from "../utils/jwt.js";
import { toPublicUser } from "../utils/publicUser.js";

/**
 * Verifies the JWT stored in the HttpOnly auth cookie and loads the matching
 * user from MongoDB onto `req.user`.
 *
 * The role and status always come from the database, never from the token or
 * request body, so a blocked or demoted user is handled immediately.
 */
export async function verifyToken(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const token: unknown = req.cookies?.[AUTH_COOKIE_NAME];

  if (typeof token !== "string" || token.length === 0) {
    throw new AppError(401, "You are not logged in. Please log in to continue.");
  }

  const payload = verifyAuthToken(token);

  if (!isValidObjectId(payload.sub)) {
    throw new AppError(401, "Invalid authentication token. Please log in again.");
  }

  const user = await User.findById(payload.sub);

  if (!user) {
    throw new AppError(401, "The account linked to this session no longer exists.");
  }

  req.user = toPublicUser(user);
  next();
}
