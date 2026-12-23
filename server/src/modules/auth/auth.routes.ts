import { Router } from "express";
import { authRateLimiter } from "../../middleware/authRateLimiter.js";
import { checkBlocked } from "../../middleware/checkBlocked.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import { verifyToken } from "../../middleware/verifyToken.js";
import {
  getCsrfToken,
  getMe,
  googleLogin,
  login,
  logout,
  register,
} from "./auth.controller.js";
import {
  googleAuthSchema,
  loginSchema,
  registerSchema,
} from "./auth.validation.js";

export const authRouter = Router();

// Issue a CSRF token (read-only, so no CSRF check is needed to call it).
authRouter.get("/csrf", getCsrfToken);

// Credential endpoints are rate limited, validated with Zod, then handled.
authRouter.post(
  "/register",
  authRateLimiter,
  validateRequest({ body: registerSchema }),
  register,
);
authRouter.post(
  "/login",
  authRateLimiter,
  validateRequest({ body: loginSchema }),
  login,
);
authRouter.post(
  "/google",
  authRateLimiter,
  validateRequest({ body: googleAuthSchema }),
  googleLogin,
);

// Logout needs a valid CSRF token (checked globally) but not a valid session,
// so users can always clear an expired or broken cookie.
authRouter.post("/logout", logout);

// Current user: requires a valid JWT cookie and an active (not blocked) account.
authRouter.get("/me", verifyToken, checkBlocked, getMe);
