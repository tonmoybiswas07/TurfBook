import type { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import { ZodError } from "zod";
import { env } from "../config/env.js";
import { AppError, type FieldError } from "../utils/AppError.js";

/** Sends one consistent error shape for every failure in the API. */
function sendError(
  res: Response,
  statusCode: number,
  message: string,
  errors?: FieldError[],
): void {
  res.status(statusCode).json({
    success: false,
    message,
    ...(errors && errors.length > 0 ? { errors } : {}),
  });
}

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
  // Errors we threw on purpose (401, 403, 404, 409, ...).
  if (error instanceof AppError) {
    sendError(res, error.statusCode, error.message, error.errors);
    return;
  }

  // Zod errors that reach the handler outside validateRequest.
  if (error instanceof ZodError) {
    sendError(
      res,
      400,
      "Validation failed",
      error.issues.map((issue) => ({
        field: issue.path.length > 0 ? issue.path.map(String).join(".") : "body",
        message: issue.message,
      })),
    );
    return;
  }

  // Mongoose schema validation failed.
  if (error instanceof mongoose.Error.ValidationError) {
    sendError(
      res,
      400,
      "Validation failed",
      Object.values(error.errors).map((fieldError) => ({
        field: fieldError.path,
        message: fieldError.message,
      })),
    );
    return;
  }

  // A malformed ObjectId was passed to a query.
  if (error instanceof mongoose.Error.CastError) {
    sendError(res, 400, `Invalid value for "${error.path}"`);
    return;
  }

  // express.json() rejects malformed JSON with a SyntaxError and status 400.
  if (
    error instanceof SyntaxError &&
    "status" in error &&
    (error as { status?: number }).status === 400
  ) {
    sendError(res, 400, "Invalid JSON in request body");
    return;
  }

  // MongoDB duplicate-key error, for example an email that is already registered.
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: number }).code === 11000
  ) {
    const keyValue = (error as { keyValue?: Record<string, unknown> }).keyValue;
    const field = keyValue ? Object.keys(keyValue)[0] : undefined;

    if (field === "email") {
      sendError(res, 409, "An account with this email already exists.");
    } else {
      sendError(res, 409, `A record with this ${field ?? "value"} already exists.`);
    }
    return;
  }

  // Anything unexpected: log it for developers, return a generic message.
  const message = error instanceof Error ? error.message : "Something went wrong";
  console.error("Unhandled error:", error);
  sendError(
    res,
    500,
    env.NODE_ENV === "production" ? "Internal server error" : message,
  );
}
