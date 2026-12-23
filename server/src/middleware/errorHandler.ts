import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env.js";

/**
 * Central error handler. Express recognises it by its four parameters, so
 * `_next` must stay in the signature even though it is not used.
 */
export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const message =
    error instanceof Error ? error.message : "Something went wrong";

  console.error("Unhandled error:", error);

  res.status(500).json({
    success: false,
    // Hide internal error details in production.
    message: env.NODE_ENV === "production" ? "Internal server error" : message,
  });
}
