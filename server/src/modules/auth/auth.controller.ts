import type { Request, Response } from "express";
import {
  CSRF_COOKIE_NAME,
  clearAuthCookie,
  clearCsrfCookie,
  generateCsrfToken,
  setAuthCookie,
  setCsrfCookie,
} from "../../utils/cookies.js";
import { signAuthToken } from "../../utils/jwt.js";
import type { PublicUser } from "../../utils/publicUser.js";
import {
  loginUser,
  loginWithGoogle,
  registerUser,
} from "./auth.service.js";
import type {
  GoogleAuthInput,
  LoginInput,
  RegisterInput,
} from "./auth.validation.js";

/**
 * Starts a logged-in session:
 * 1. signs a JWT and stores it in an HttpOnly cookie,
 * 2. creates a fresh CSRF token cookie (rotated on every login),
 * 3. returns the CSRF token so the frontend can send it in headers.
 */
function startSession(res: Response, user: PublicUser): string {
  const token = signAuthToken(user.id);
  const csrfToken = generateCsrfToken();

  setAuthCookie(res, token);
  setCsrfCookie(res, csrfToken);

  return csrfToken;
}

/** POST /api/auth/register — create a player account and log in. */
export async function register(req: Request, res: Response): Promise<void> {
  const input = req.body as RegisterInput;
  const user = await registerUser(input);
  const csrfToken = startSession(res, user);

  res.status(201).json({
    success: true,
    message: "Account created successfully",
    data: { user, csrfToken },
  });
}

/** POST /api/auth/login — log in with email and password. */
export async function login(req: Request, res: Response): Promise<void> {
  const input = req.body as LoginInput;
  const user = await loginUser(input);
  const csrfToken = startSession(res, user);

  res.status(200).json({
    success: true,
    message: "Logged in successfully",
    data: { user, csrfToken },
  });
}

/** POST /api/auth/google — log in or sign up with a Google ID token. */
export async function googleLogin(req: Request, res: Response): Promise<void> {
  const input = req.body as GoogleAuthInput;
  const { user, isNewUser } = await loginWithGoogle(input);
  const csrfToken = startSession(res, user);

  res.status(200).json({
    success: true,
    message: isNewUser
      ? "Account created with Google"
      : "Logged in with Google",
    data: { user, csrfToken, isNewUser },
  });
}

/** POST /api/auth/logout — clear the session cookies. */
export function logout(_req: Request, res: Response): void {
  clearAuthCookie(res);
  clearCsrfCookie(res);

  res.status(200).json({
    success: true,
    message: "Logged out successfully",
    data: null,
  });
}

/** GET /api/auth/me — the currently logged-in user (requires verifyToken). */
export function getMe(req: Request, res: Response): void {
  res.status(200).json({
    success: true,
    message: "Current user fetched successfully",
    data: { user: req.user },
  });
}

/**
 * GET /api/auth/csrf — returns the CSRF token for the double-submit cookie.
 * Reuses the existing token if there is one, otherwise creates a new one.
 */
export function getCsrfToken(req: Request, res: Response): void {
  const existingToken: unknown = req.cookies?.[CSRF_COOKIE_NAME];
  const csrfToken =
    typeof existingToken === "string" && existingToken.length === 64
      ? existingToken
      : generateCsrfToken();

  setCsrfCookie(res, csrfToken);

  res.status(200).json({
    success: true,
    message: "CSRF token ready",
    data: { csrfToken },
  });
}
