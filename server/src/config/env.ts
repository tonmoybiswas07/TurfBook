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
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error("Invalid environment variables:");
  console.error(z.prettifyError(parsedEnv.error));
  console.error("\nTip: copy server/.env.example to server/.env and try again.");
  process.exit(1);
}

export const env = parsedEnv.data;
