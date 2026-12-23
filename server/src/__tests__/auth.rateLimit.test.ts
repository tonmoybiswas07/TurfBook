import test, { after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import {
  fetchCsrf,
  postWithCsrf,
  startTestApp,
} from "./helpers.js";

// Deliberately low limits so the test can exhaust them quickly.
const RATE_LIMIT_MAX = 3;
const ctx = await startTestApp({
  AUTH_RATE_LIMIT_MAX: String(RATE_LIMIT_MAX),
  AUTH_RATE_LIMIT_WINDOW_MINUTES: "15",
});
after(async () => {
  await ctx.close();
});

const { app } = ctx;

test("auth endpoints share a rate limit and return 429 after too many attempts", async () => {
  const agent = request.agent(app);
  const csrf = await fetchCsrf(agent);

  // Attempt 1: failed login (counts).
  const first = await postWithCsrf(
    agent,
    "/api/auth/login",
    { email: "nobody@example.com", password: "WrongPass123" },
    csrf,
  );
  assert.equal(first.status, 401);
  assert.ok(first.headers["ratelimit-policy"] || first.headers["ratelimit"]);

  // Attempt 2: invalid registration body still passes through the limiter first (counts).
  const second = await postWithCsrf(agent, "/api/auth/register", {}, csrf);
  assert.equal(second.status, 400);

  // Attempt 3: Google endpoint while not configured (counts).
  const third = await postWithCsrf(
    agent,
    "/api/auth/google",
    { credential: "x".repeat(40) },
    csrf,
  );
  assert.equal(third.status, 503);

  // Attempt 4: blocked by the shared limiter, whatever the endpoint.
  const fourth = await postWithCsrf(
    agent,
    "/api/auth/login",
    { email: "nobody@example.com", password: "WrongPass123" },
    csrf,
  );
  assert.equal(fourth.status, 429);
  assert.equal(fourth.body.success, false);
  assert.match(fourth.body.message, /too many authentication attempts/i);

  const registerAfterLimit = await postWithCsrf(
    agent,
    "/api/auth/register",
    {
      name: "Rate Limited",
      email: "ratelimited@example.com",
      password: "Password123",
    },
    csrf,
  );
  assert.equal(registerAfterLimit.status, 429);

  const googleAfterLimit = await postWithCsrf(
    agent,
    "/api/auth/google",
    { credential: "x".repeat(40) },
    csrf,
  );
  assert.equal(googleAfterLimit.status, 429);

  // Read-only auth endpoints are not rate limited by this middleware.
  await agent.get("/api/auth/csrf").expect(200);
  const me = await agent.get("/api/auth/me");
  assert.equal(me.status, 401);

  // Other API routes are unaffected.
  const health = await request(app).get("/api/health");
  assert.equal(health.status, 200);
});
