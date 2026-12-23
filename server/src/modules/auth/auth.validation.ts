import { z } from "zod";

/** Trims and lowercases the email before checking its format. */
const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "Please enter a valid email address" }));

/**
 * Public registration accepts ONLY name, email and password.
 * `strictObject` rejects unknown keys, so sending `role`, `status` or any
 * other extra field fails validation instead of being trusted.
 */
export const registerSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(80, "Name must be at most 80 characters"),
  email: emailField,
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    // bcrypt only uses the first 72 bytes, so longer passwords are rejected.
    .max(72, "Password must be at most 72 characters")
    .regex(/[A-Za-z]/, "Password must include at least one letter")
    .regex(/\d/, "Password must include at least one number"),
});

export const loginSchema = z.strictObject({
  email: emailField,
  password: z.string().min(1, "Password is required").max(72, "Password is too long"),
});

export const googleAuthSchema = z.strictObject({
  // A Google ID token ("credential") is a long JWT issued by Google.
  credential: z.string().trim().min(20, "Google credential is required"),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type GoogleAuthInput = z.infer<typeof googleAuthSchema>;
