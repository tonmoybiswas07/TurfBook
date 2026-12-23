import bcrypt from "bcrypt";
import { env } from "../config/env.js";

/** Hashes a plain-text password with bcrypt. Only the hash is ever stored. */
export async function hashPassword(plainPassword: string): Promise<string> {
  return bcrypt.hash(plainPassword, env.BCRYPT_SALT_ROUNDS);
}

/** Compares a plain-text password against a stored bcrypt hash. */
export async function verifyPassword(
  plainPassword: string,
  passwordHash: string,
): Promise<boolean> {
  return bcrypt.compare(plainPassword, passwordHash);
}
