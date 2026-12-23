import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../config/env.js";
import { AppError } from "./AppError.js";

export interface AuthTokenPayload {
  /** The id of the authenticated user. */
  sub: string;
}

/** Creates a signed JWT for the given user id. */
export function signAuthToken(userId: string): string {
  return jwt.sign({ sub: userId }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions["expiresIn"],
  });
}

/**
 * Verifies a JWT and returns its payload.
 * Throws an AppError (401) when the token is missing, tampered with or expired.
 */
export function verifyAuthToken(token: string): AuthTokenPayload {
  let decoded: string | jwt.JwtPayload;

  try {
    decoded = jwt.verify(token, env.JWT_SECRET);
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new AppError(401, "Your session has expired. Please log in again.");
    }
    throw new AppError(401, "Invalid authentication token. Please log in again.");
  }

  if (typeof decoded === "string" || typeof decoded.sub !== "string") {
    throw new AppError(401, "Invalid authentication token. Please log in again.");
  }

  return { sub: decoded.sub };
}
