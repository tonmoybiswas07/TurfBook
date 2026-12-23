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
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error("Invalid environment variables:");
  console.error(z.prettifyError(parsedEnv.error));
  console.error("\nTip: copy server/.env.example to server/.env and try again.");
  process.exit(1);
}

export const env = parsedEnv.data;
