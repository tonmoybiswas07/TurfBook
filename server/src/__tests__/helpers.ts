/**
 * Shared helpers for the backend test files.
 *
 * IMPORTANT: test environment variables are set BEFORE the app/config modules
 * are imported dynamically, because `config/env.ts` reads `process.env` once
 * when it is first loaded. Each test file runs in its own process.
 */
import bcrypt from "bcrypt";
import jwt, { type SignOptions } from "jsonwebtoken";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import type { Express } from "express";

export const TEST_JWT_SECRET = "turfbook-test-secret-that-is-at-least-32-chars";
export const TEST_CLIENT_URL = "http://localhost:3000";
export const TEST_PASSWORD = "Password123";
export const TEST_BCRYPT_ROUNDS = 4;

export const AUTH_COOKIE = "turfbook_token";
export const CSRF_COOKIE = "turfbook_csrf";

export type TestAgent = ReturnType<typeof request.agent>;

export interface TestApp {
  app: Express;
  env: typeof import("../config/env.js").env;
  models: typeof import("../models/index.js");
  mongod: MongoMemoryServer;
  close: () => Promise<void>;
}

/** Boots the real Express app against a throwaway in-memory MongoDB. */
export async function startTestApp(
  overrides: Record<string, string> = {},
): Promise<TestApp> {
  Object.assign(process.env, {
    NODE_ENV: "test",
    PORT: "5001",
    CLIENT_URL: TEST_CLIENT_URL,
    JWT_SECRET: TEST_JWT_SECRET,
    JWT_EXPIRES_IN: "1h",
    GOOGLE_CLIENT_ID: "",
    BCRYPT_SALT_ROUNDS: String(TEST_BCRYPT_ROUNDS),
    AUTH_RATE_LIMIT_WINDOW_MINUTES: "15",
    AUTH_RATE_LIMIT_MAX: "1000",
    ...overrides,
  });

  const mongod = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongod.getUri("turfbook_test");

  const { env } = await import("../config/env.js");
  const { app } = await import("../app.js");
  const models = await import("../models/index.js");

  await mongoose.connect(env.MONGODB_URI);

  // `init()` waits for indexes to be created, so unique-index tests are reliable.
  await Promise.all([
    models.User.init(),
    models.Turf.init(),
    models.Slot.init(),
    models.Booking.init(),
    models.Payment.init(),
  ]);

  return {
    app,
    env,
    models,
    mongod,
    close: async () => {
      await mongoose.disconnect();
      await mongod.stop();
    },
  };
}

/** Fetches (or creates) a CSRF token and stores its cookie on the agent. */
export async function fetchCsrf(agent: TestAgent): Promise<string> {
  const res = await agent.get("/api/auth/csrf").expect(200);
  return res.body.data.csrfToken as string;
}

/** Sends a POST request with the double-submit CSRF header. */
export function postWithCsrf(
  agent: TestAgent,
  path: string,
  body: unknown,
  csrfToken: string,
): request.Test {
  return agent
    .post(path)
    .set("x-csrf-token", csrfToken)
    .send(body as object);
}

/** Returns every Set-Cookie header value from a response. */
export function setCookies(res: { headers: Record<string, unknown> }): string[] {
  const raw = res.headers["set-cookie"];
  if (Array.isArray(raw)) return raw as string[];
  if (typeof raw === "string") return [raw];
  return [];
}

/** Finds a specific cookie in the Set-Cookie headers of a response. */
export function findSetCookie(
  res: { headers: Record<string, unknown> },
  name: string,
): string | undefined {
  return setCookies(res).find((cookie) => cookie.startsWith(`${name}=`));
}

/** Creates a `Cookie` header value for a single cookie. */
export function cookieHeader(name: string, value: string): string {
  return `${name}=${value}`;
}

/** Signs a JWT with the test secret (or a custom secret/expiry for bad-token tests). */
export function signToken(
  userId: string,
  secret: string = TEST_JWT_SECRET,
  expiresIn: SignOptions["expiresIn"] = "1h",
): string {
  return jwt.sign({ sub: userId }, secret, { expiresIn });
}

/** Changes part of the JWT payload so the signature no longer matches. */
export function tamperToken(token: string): string {
  const [header, payload, signature] = token.split(".");
  const index = Math.floor(payload.length / 2);
  const replacement = payload[index] === "A" ? "B" : "A";
  const tamperedPayload =
    payload.slice(0, index) + replacement + payload.slice(index + 1);
  return [header, tamperedPayload, signature].join(".");
}

export async function hashTestPassword(
  password: string = TEST_PASSWORD,
): Promise<string> {
  return bcrypt.hash(password, TEST_BCRYPT_ROUNDS);
}

/** Logs in through the real API and returns the agent with session cookies. */
export async function loginAs(
  app: Express,
  email: string,
  password: string = TEST_PASSWORD,
): Promise<{ agent: TestAgent; csrfToken: string; user: Record<string, unknown> }> {
  const agent = request.agent(app);
  const csrf = await fetchCsrf(agent);
  const res = await agent
    .post("/api/auth/login")
    .set("x-csrf-token", csrf)
    .send({ email, password })
    .expect(200);

  return {
    agent,
    csrfToken: res.body.data.csrfToken as string,
    user: res.body.data.user as Record<string, unknown>,
  };
}

/** Lightweight shape check: a user object must never contain secrets. */
export function assertNoSecrets(user: Record<string, unknown>): void {
  if ("passwordHash" in user) {
    throw new Error("passwordHash must never be exposed to clients");
  }
  if ("googleId" in user) {
    throw new Error("googleId must never be exposed to clients");
  }
  if ("password" in user) {
    throw new Error("password must never be exposed to clients");
  }
}
