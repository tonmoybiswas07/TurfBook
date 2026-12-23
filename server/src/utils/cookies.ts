import crypto from "node:crypto";
import type { CookieOptions, Response } from "express";
import { env } from "../config/env.js";
import { durationToMs } from "./duration.js";

export const AUTH_COOKIE_NAME = "turfbook_token";
export const CSRF_COOKIE_NAME = "turfbook_csrf";
export const CSRF_HEADER_NAME = "x-csrf-token";

const isProduction = env.NODE_ENV === "production";

/**
 * In production the client and API may run on different sites, which requires
 * `SameSite=None` together with `Secure`. Locally both run on localhost, so
 * `Lax` is enough and works over plain HTTP.
 */
function baseCookieOptions(): CookieOptions {
  return {
    path: "/",
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
  };
}

export function generateCsrfToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

/** Stores the JWT in an HttpOnly cookie that JavaScript on the page cannot read. */
export function setAuthCookie(res: Response, token: string): void {
  res.cookie(AUTH_COOKIE_NAME, token, {
    ...baseCookieOptions(),
    httpOnly: true,
    maxAge: durationToMs(env.JWT_EXPIRES_IN),
  });
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(AUTH_COOKIE_NAME, {
    ...baseCookieOptions(),
    httpOnly: true,
  });
}

/**
 * Stores the CSRF token in a readable cookie. The browser app reads this value
 * and echoes it back in the `X-CSRF-Token` header (double-submit pattern).
 */
export function setCsrfCookie(res: Response, csrfToken: string): void {
  res.cookie(CSRF_COOKIE_NAME, csrfToken, {
    ...baseCookieOptions(),
    httpOnly: false,
    maxAge: durationToMs(env.JWT_EXPIRES_IN),
  });
}

export function clearCsrfCookie(res: Response): void {
  res.clearCookie(CSRF_COOKIE_NAME, {
    ...baseCookieOptions(),
    httpOnly: false,
  });
}
