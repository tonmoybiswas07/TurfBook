/**
 * Small helpers shared by the Stage 4 slot and booking test files.
 * This file is not a test suite (it does not end in `.test.ts`).
 */
import request from "supertest";
import type { Express } from "express";
import {
  AUTH_COOKIE,
  CSRF_COOKIE,
  signToken,
  type TestAgent,
} from "./helpers.js";
import { todayDateOnly } from "../utils/bookingTime.js";

/** Returns the calendar date `days` from today (IST) as YYYY-MM-DD. */
export function dateKeyOffset(days: number): string {
  const date = new Date(`${todayDateOnly()}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** A valid POST /api/slots body for a future date. */
export function validSlotBody(
  turfId: string,
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    turfId,
    date: dateKeyOffset(3),
    startTime: "07:00",
    endTime: "08:00",
    price: 1000,
    status: "available",
    ...overrides,
  };
}

/** Sends a PATCH request with the double-submit CSRF header. */
export function patchWithCsrf(
  agent: TestAgent,
  path: string,
  body: unknown,
  csrfToken: string,
): request.Test {
  return agent
    .patch(path)
    .set("x-csrf-token", csrfToken)
    .send(body as object);
}

/** Sends a DELETE request with the double-submit CSRF header. */
export function deleteWithCsrf(
  agent: TestAgent,
  path: string,
  csrfToken: string,
): request.Test {
  return agent.delete(path).set("x-csrf-token", csrfToken);
}

/**
 * Builds a request authenticated as `userId` with a signed JWT cookie and a
 * matching CSRF cookie/header pair. Useful for concurrent test requests where
 * sharing one cookie-jar agent could confuse results.
 */
export function signedRequest(
  app: Express,
  options: {
    userId: string;
    method: "get" | "post" | "patch" | "delete";
    path: string;
    body?: unknown;
    csrfToken?: string;
  },
): request.Test {
  const csrfToken = options.csrfToken ?? "test-csrf-token";
  const req = request(app)[options.method](options.path).set(
      "Cookie",
      `${AUTH_COOKIE}=${signToken(options.userId)}; ${CSRF_COOKIE}=${csrfToken}`,
    );

  if (options.method !== "get") {
    req.set("x-csrf-token", csrfToken);
  }
  if (options.body !== undefined) {
    req.send(options.body as object);
  }

  return req;
}
