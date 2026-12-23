import { timingSafeEqual } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { AppError } from "../utils/AppError.js";
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from "../utils/cookies.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const CSRF_ERROR_MESSAGE =
  "Invalid or missing CSRF token. Please refresh the page and try again.";

/**
 * Double-submit cookie CSRF protection for cookie-based authentication.
 *
 * Read-only requests pass through. Every POST/PUT/PATCH/DELETE request must
 * send the same random token twice: once in the readable `turfbook_csrf`
 * cookie (set by the server) and once in the `X-CSRF-Token` header (set by
 * our frontend). A malicious site cannot read our cookie, so it cannot forge
 * the header, and browsers will not let it set custom headers cross-origin
 * without CORS approval.
 */
export function csrfProtection(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (SAFE_METHODS.has(req.method.toUpperCase())) {
    next();
    return;
  }

  const cookieToken: unknown = req.cookies?.[CSRF_COOKIE_NAME];
  const headerToken = req.get(CSRF_HEADER_NAME);

  if (
    typeof cookieToken !== "string" ||
    !headerToken ||
    cookieToken.length !== headerToken.length
  ) {
    throw new AppError(403, CSRF_ERROR_MESSAGE);
  }

  const cookieBuffer = Buffer.from(cookieToken);
  const headerBuffer = Buffer.from(headerToken);

  if (
    cookieBuffer.length !== headerBuffer.length ||
    !timingSafeEqual(cookieBuffer, headerBuffer)
  ) {
    throw new AppError(403, CSRF_ERROR_MESSAGE);
  }

  next();
}
