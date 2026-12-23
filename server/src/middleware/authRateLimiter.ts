import { rateLimit } from "express-rate-limit";
import { env } from "../config/env.js";

/**
 * Limits repeated login, registration and Google sign-in attempts from the
 * same IP address to slow down password guessing and abuse.
 */
export const authRateLimiter = rateLimit({
  windowMs: env.AUTH_RATE_LIMIT_WINDOW_MINUTES * 60 * 1000,
  limit: env.AUTH_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      message: "Too many authentication attempts. Please try again later.",
    });
  },
});
