import dotenv from "dotenv";
import { z } from "zod";

// Load variables from `.env` into process.env before validating them.
// `quiet` hides dotenv's promotional startup message.
dotenv.config({ quiet: true });

/**
 * Single source of truth for environment variables.
 * If something is missing or malformed, the server stops immediately with a
 * clear message instead of failing later at runtime.
 */
const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  // 5001 avoids collisions with macOS AirPlay Receiver, which uses port 5000.
  PORT: z.coerce.number().int().min(1).max(65535).default(5001),
  MONGODB_URI: z.string().trim().min(1, "MONGODB_URI is required"),
  CLIENT_URL: z
    .url({ error: "CLIENT_URL must be a valid URL, e.g. http://localhost:3000" })
    .default("http://localhost:3000"),

  // --- Stage 2: authentication ---------------------------------------------
  JWT_SECRET: z
    .string()
    .min(32, "JWT_SECRET must be at least 32 characters long"),
  // Short duration format: 7d, 12h, 30m or 3600s.
  JWT_EXPIRES_IN: z
    .string()
    .regex(
      /^\d+[smhd]$/,
      "JWT_EXPIRES_IN must look like 7d, 12h, 30m or 3600s",
    )
    .default("7d"),
  // Optional so the API can run before Google sign-in is set up. When empty,
  // POST /api/auth/google responds with 503 instead of accepting tokens.
  GOOGLE_CLIENT_ID: z.string().trim().default(""),
  BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(4).max(15).default(10),
  AUTH_RATE_LIMIT_WINDOW_MINUTES: z.coerce
    .number()
    .int()
    .min(1)
    .max(1440)
    .default(15),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(100000).default(10),

  // --- Stage 5: Stripe payments (TEST MODE ONLY) -----------------------------
  // Secret API key. Kept on the server only — never sent to the browser.
  // Optional so the API still boots without Stripe; payment endpoints then
  // answer 503 until a key is configured (same idea as GOOGLE_CLIENT_ID).
  // Live keys (sk_live_… / rk_live_…) are rejected on purpose: this project
  // must never move real money.
  STRIPE_SECRET_KEY: z
    .string()
    .trim()
    .refine(
      (value) =>
        value === "" ||
        value.startsWith("sk_test_") ||
        value.startsWith("rk_test_"),
      {
        error:
          "STRIPE_SECRET_KEY must be empty or a Stripe TEST key (sk_test_… or rk_test_…). Live keys are not allowed.",
      },
    )
    .default(""),
  // Signing secret of the Stripe webhook endpoint (whsec_…). Used to verify
  // the Stripe-Signature header on every webhook callback.
  STRIPE_WEBHOOK_SECRET: z.string().trim().default(""),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error("Invalid environment variables:");
  console.error(z.prettifyError(parsedEnv.error));
  console.error("\nTip: copy server/.env.example to server/.env and try again.");
  process.exit(1);
}

export const env = parsedEnv.data;
