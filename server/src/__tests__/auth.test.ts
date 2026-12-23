import test, { after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import {
  AUTH_COOKIE,
  CSRF_COOKIE,
  TEST_CLIENT_URL,
  TEST_JWT_SECRET,
  TEST_PASSWORD,
  assertNoSecrets,
  cookieHeader,
  fetchCsrf,
  findSetCookie,
  hashTestPassword,
  postWithCsrf,
  setCookies,
  signToken,
  startTestApp,
  tamperToken,
} from "./helpers.js";

// GOOGLE_CLIENT_ID is intentionally empty in this file (tests the 503 path).
const ctx = await startTestApp();
after(async () => {
  await ctx.close();
});

const { app, models } = ctx;
const { User } = models;

// ---------------------------------------------------------------------------
// Foundation / CORS (kept from Stage 1, now with credentials)
// ---------------------------------------------------------------------------

test("GET /api/health returns 200 when the database is connected", async () => {
  const res = await request(app).get("/api/health").expect(200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.database.status, "connected");
});

test("CORS allows only the configured client origin, with credentials", async () => {
  const allowed = await request(app)
    .get("/api/health")
    .set("Origin", TEST_CLIENT_URL)
    .expect(200);
  assert.equal(allowed.headers["access-control-allow-origin"], TEST_CLIENT_URL);
  assert.equal(allowed.headers["access-control-allow-credentials"], "true");

  const denied = await request(app)
    .get("/api/health")
    .set("Origin", "http://evil.example")
    .expect(200);
  assert.equal(denied.headers["access-control-allow-origin"], undefined);
});

test("CORS preflight allows the X-CSRF-Token header", async () => {
  const res = await request(app)
    .options("/api/auth/login")
    .set("Origin", TEST_CLIENT_URL)
    .set("Access-Control-Request-Method", "POST")
    .set("Access-Control-Request-Headers", "content-type, x-csrf-token");
  assert.equal(res.status, 204);
  assert.equal(res.headers["access-control-allow-origin"], TEST_CLIENT_URL);
  assert.equal(res.headers["access-control-allow-credentials"], "true");
  assert.match(
    String(res.headers["access-control-allow-headers"]).toLowerCase(),
    /x-csrf-token/,
  );
});

// ---------------------------------------------------------------------------
// CSRF protection
// ---------------------------------------------------------------------------

test("GET /api/auth/csrf issues a token and reuses the existing one", async () => {
  const agent = request.agent(app);
  const first = await agent.get("/api/auth/csrf").expect(200);
  const token = first.body.data.csrfToken as string;

  assert.match(token, /^[a-f0-9]{64}$/);
  const cookie = findSetCookie(first, CSRF_COOKIE);
  assert.ok(cookie, "expected a CSRF cookie");
  assert.doesNotMatch(cookie, /HttpOnly/i);

  const second = await agent.get("/api/auth/csrf").expect(200);
  assert.equal(second.body.data.csrfToken, token);
});

test("state-changing requests need a matching CSRF cookie and header", async () => {
  const agent = request.agent(app);
  await fetchCsrf(agent);

  const body = {
    name: "No Csrf",
    email: "no-csrf@example.com",
    password: TEST_PASSWORD,
  };

  const noHeader = await agent.post("/api/auth/register").send(body);
  assert.equal(noHeader.status, 403);
  assert.equal(noHeader.body.success, false);
  assert.match(noHeader.body.message, /csrf/i);

  const wrongHeader = await agent
    .post("/api/auth/register")
    .set("x-csrf-token", "a".repeat(64))
    .send(body);
  assert.equal(wrongHeader.status, 403);

  // Header without the cookie (for example a cross-site form post) is rejected.
  const noCookie = await request(app)
    .post("/api/auth/logout")
    .set("x-csrf-token", "a".repeat(64));
  assert.equal(noCookie.status, 403);

  const wrongLength = await agent
    .post("/api/auth/register")
    .set("x-csrf-token", "short")
    .send(body);
  assert.equal(wrongLength.status, 403);

  assert.equal(await User.countDocuments({ email: "no-csrf@example.com" }), 0);
});

test("malformed JSON returns a consistent 400 error response", async () => {
  const agent = request.agent(app);
  const csrf = await fetchCsrf(agent);
  const res = await agent
    .post("/api/auth/login")
    .set("x-csrf-token", csrf)
    .set("Content-Type", "application/json")
    .send('{"email":');
  assert.equal(res.status, 400);
  assert.equal(res.body.success, false);
  assert.match(res.body.message, /invalid json/i);
});

test("unknown routes return the standard 404 error shape", async () => {
  const res = await request(app).get("/api/does-not-exist").expect(404);
  assert.equal(res.body.success, false);
  assert.match(res.body.message, /route not found/i);
});

// ---------------------------------------------------------------------------
// Registration
// ---------------------------------------------------------------------------

test("registration validates name, email and password", async () => {
  const agent = request.agent(app);
  const csrf = await fetchCsrf(agent);

  const cases: Array<{
    label: string;
    field: string;
    body: Record<string, unknown>;
  }> = [
    {
      label: "short name",
      field: "name",
      body: { name: "A", email: "valid@example.com", password: TEST_PASSWORD },
    },
    {
      label: "invalid email",
      field: "email",
      body: { name: "Valid Name", email: "not-an-email", password: TEST_PASSWORD },
    },
    {
      label: "short password",
      field: "password",
      body: { name: "Valid Name", email: "weak1@example.com", password: "short1" },
    },
    {
      label: "letters only password",
      field: "password",
      body: {
        name: "Valid Name",
        email: "weak2@example.com",
        password: "onlyletters",
      },
    },
    {
      label: "numbers only password",
      field: "password",
      body: { name: "Valid Name", email: "weak3@example.com", password: "12345678" },
    },
    {
      label: "too long password",
      field: "password",
      body: {
        name: "Valid Name",
        email: "weak4@example.com",
        password: "a1".repeat(40),
      },
    },
  ];

  for (const { label, field, body } of cases) {
    const res = await postWithCsrf(agent, "/api/auth/register", body, csrf);
    assert.equal(res.status, 400, `${label}: expected 400, got ${res.status}`);
    assert.equal(res.body.success, false);
    assert.ok(
      Array.isArray(res.body.errors) &&
        res.body.errors.some((error: { field: string }) => error.field === field),
      `${label}: expected a field error on "${field}", got ${JSON.stringify(res.body)}`,
    );
  }

  const emails = cases.map((item) => String(item.body.email));
  assert.equal(await User.countDocuments({ email: { $in: emails } }), 0);
});

test("registration creates an active player, hashes the password and sets cookies", async () => {
  const agent = request.agent(app);
  const csrf = await fetchCsrf(agent);

  const res = await postWithCsrf(
    agent,
    "/api/auth/register",
    {
      name: "  New Player  ",
      email: "  New.Player@Example.com ",
      password: TEST_PASSWORD,
    },
    csrf,
  ).expect(201);

  assert.equal(res.body.success, true);
  const user = res.body.data.user as Record<string, unknown>;
  assert.equal(user.name, "New Player");
  assert.equal(user.email, "new.player@example.com");
  assert.equal(user.role, "player");
  assert.equal(user.status, "active");
  assert.equal(typeof user.id, "string");
  assertNoSecrets(user);

  // The CSRF token is rotated after login/registration.
  const newCsrf = res.body.data.csrfToken as string;
  assert.match(newCsrf, /^[a-f0-9]{64}$/);
  assert.notEqual(newCsrf, csrf);

  // JWT cookie is HttpOnly; CSRF cookie is readable by the browser.
  const authCookie = findSetCookie(res, AUTH_COOKIE);
  assert.ok(authCookie, "expected an auth cookie");
  assert.match(authCookie, /HttpOnly/i);
  assert.match(authCookie, /SameSite=Lax/i);
  assert.match(authCookie, /Path=\//i);

  const csrfCookie = findSetCookie(res, CSRF_COOKIE);
  assert.ok(csrfCookie, "expected a CSRF cookie");
  assert.doesNotMatch(csrfCookie, /HttpOnly/i);
  assert.ok(csrfCookie.startsWith(`${CSRF_COOKIE}=${newCsrf}`));

  // The database stores a bcrypt hash, never the plain password.
  const stored = await User.findOne({ email: "new.player@example.com" }).select(
    "+passwordHash",
  );
  assert.ok(stored);
  assert.ok(stored.passwordHash?.startsWith("$2"));
  assert.notEqual(stored.passwordHash, TEST_PASSWORD);
  assert.equal(stored.role, "player");
  assert.equal(stored.status, "active");
  assert.ok(stored.createdAt instanceof Date);
  assert.ok(stored.updatedAt instanceof Date);

  // The session cookie gives access to /me straight away.
  const me = await agent.get("/api/auth/me").expect(200);
  assert.equal(me.body.data.user.email, "new.player@example.com");
  assertNoSecrets(me.body.data.user as Record<string, unknown>);
});

test("registration rejects client-supplied role, status and unknown fields", async () => {
  const agent = request.agent(app);
  const csrf = await fetchCsrf(agent);

  const attempts = [
    { role: "admin" },
    { role: "owner" },
    { role: "player" },
    { status: "blocked" },
    { status: "active" },
    { isAdmin: true },
  ];

  for (const [index, extra] of attempts.entries()) {
    const res = await postWithCsrf(
      agent,
      "/api/auth/register",
      {
        name: "Sneaky User",
        email: `sneaky${index}@example.com`,
        password: TEST_PASSWORD,
        ...extra,
      },
      csrf,
    );
    assert.equal(
      res.status,
      400,
      `extra field ${JSON.stringify(extra)} should be rejected`,
    );
    assert.equal(res.body.success, false);
    assert.ok(Array.isArray(res.body.errors));
  }

  assert.equal(await User.countDocuments({ email: /^sneaky/ }), 0);
});

test("registration rejects duplicate emails with 409", async () => {
  const agent = request.agent(app);
  const csrf = await fetchCsrf(agent);

  const first = await postWithCsrf(
    agent,
    "/api/auth/register",
    { name: "First User", email: "duplicate@example.com", password: TEST_PASSWORD },
    csrf,
  ).expect(201);

  // Registration rotates the CSRF token, so use the fresh one.
  const rotatedCsrf = first.body.data.csrfToken as string;

  const duplicate = await postWithCsrf(
    agent,
    "/api/auth/register",
    { name: "Second User", email: "DUPLICATE@example.com", password: TEST_PASSWORD },
    rotatedCsrf,
  );
  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.body.success, false);
  assert.match(duplicate.body.message, /already exists/i);

  assert.equal(await User.countDocuments({ email: "duplicate@example.com" }), 1);
});

// ---------------------------------------------------------------------------
// Login
// ---------------------------------------------------------------------------

test("login succeeds with correct credentials and rotates the CSRF token", async () => {
  await User.create({
    name: "Login User",
    email: "login@example.com",
    passwordHash: await hashTestPassword(),
    role: "player",
    status: "active",
  });

  const agent = request.agent(app);
  const csrf = await fetchCsrf(agent);

  const res = await agent
    .post("/api/auth/login")
    .set("x-csrf-token", csrf)
    .send({ email: "  LOGIN@Example.com ", password: TEST_PASSWORD })
    .expect(200);

  assert.equal(res.body.success, true);
  const user = res.body.data.user as Record<string, unknown>;
  assert.equal(user.email, "login@example.com");
  assert.equal(user.role, "player");
  assertNoSecrets(user);

  assert.match(findSetCookie(res, AUTH_COOKIE) ?? "", /HttpOnly/i);
  assert.ok(findSetCookie(res, CSRF_COOKIE));

  const rotated = res.body.data.csrfToken as string;
  assert.match(rotated, /^[a-f0-9]{64}$/);
  assert.notEqual(rotated, csrf);

  const me = await agent.get("/api/auth/me").expect(200);
  assert.equal(me.body.data.user.email, "login@example.com");
});

test("login returns the same generic 401 for wrong password and unknown email", async () => {
  await User.create({
    name: "Wrong Pass",
    email: "wrongpass@example.com",
    passwordHash: await hashTestPassword(),
    role: "player",
    status: "active",
  });

  const agent = request.agent(app);
  const csrf = await fetchCsrf(agent);

  const wrongPassword = await agent
    .post("/api/auth/login")
    .set("x-csrf-token", csrf)
    .send({ email: "wrongpass@example.com", password: "WrongPass123" });
  assert.equal(wrongPassword.status, 401);
  assert.equal(wrongPassword.body.success, false);
  assert.equal(wrongPassword.body.message, "Invalid email or password.");
  assert.equal(findSetCookie(wrongPassword, AUTH_COOKIE), undefined);

  const unknownEmail = await agent
    .post("/api/auth/login")
    .set("x-csrf-token", csrf)
    .send({ email: "nobody@example.com", password: TEST_PASSWORD });
  assert.equal(unknownEmail.status, 401);
  assert.equal(unknownEmail.body.message, wrongPassword.body.message);
  assert.equal(findSetCookie(unknownEmail, AUTH_COOKIE), undefined);
});

test("login rejects extra fields such as role and validates the body", async () => {
  await User.create({
    name: "Strict Login",
    email: "strict-login@example.com",
    passwordHash: await hashTestPassword(),
    role: "player",
    status: "active",
  });

  const agent = request.agent(app);
  const csrf = await fetchCsrf(agent);

  const withRole = await agent
    .post("/api/auth/login")
    .set("x-csrf-token", csrf)
    .send({
      email: "strict-login@example.com",
      password: TEST_PASSWORD,
      role: "admin",
    });
  assert.equal(withRole.status, 400);
  assert.equal(withRole.body.success, false);

  const missingPassword = await agent
    .post("/api/auth/login")
    .set("x-csrf-token", csrf)
    .send({ email: "strict-login@example.com" });
  assert.equal(missingPassword.status, 400);
  assert.ok(
    missingPassword.body.errors.some(
      (error: { field: string }) => error.field === "password",
    ),
  );
});

// ---------------------------------------------------------------------------
// Current user / token verification
// ---------------------------------------------------------------------------

test("GET /api/auth/me accepts a valid cookie and rejects invalid or expired tokens", async () => {
  const user = await User.create({
    name: "Me User",
    email: "me@example.com",
    passwordHash: await hashTestPassword(),
    role: "player",
    status: "active",
  });
  const userId = user._id.toString();

  // Valid token in the HttpOnly cookie.
  const validToken = signToken(userId);
  const ok = await request(app)
    .get("/api/auth/me")
    .set("Cookie", cookieHeader(AUTH_COOKIE, validToken))
    .expect(200);
  assert.equal(ok.body.data.user.email, "me@example.com");

  // No cookie at all.
  const noCookie = await request(app).get("/api/auth/me").expect(401);
  assert.equal(noCookie.body.success, false);

  // Token under the wrong cookie name is ignored.
  await request(app)
    .get("/api/auth/me")
    .set("Cookie", cookieHeader("some_other_cookie", validToken))
    .expect(401);

  // Not a JWT at all.
  await request(app)
    .get("/api/auth/me")
    .set("Cookie", cookieHeader(AUTH_COOKIE, "not-a-jwt"))
    .expect(401);

  // Payload changed after signing -> signature check fails.
  const tampered = await request(app)
    .get("/api/auth/me")
    .set("Cookie", cookieHeader(AUTH_COOKIE, tamperToken(validToken)));
  assert.equal(tampered.status, 401);
  assert.match(tampered.body.message, /invalid authentication token/i);

  // Signed with the wrong secret.
  const wrongSecret = signToken(
    userId,
    "a-completely-different-secret-that-is-long-enough",
  );
  await request(app)
    .get("/api/auth/me")
    .set("Cookie", cookieHeader(AUTH_COOKIE, wrongSecret))
    .expect(401);

  // Expired token.
  const expiredToken = jwt.sign({ sub: userId }, TEST_JWT_SECRET, {
    expiresIn: -10,
  });
  const expired = await request(app)
    .get("/api/auth/me")
    .set("Cookie", cookieHeader(AUTH_COOKIE, expiredToken));
  assert.equal(expired.status, 401);
  assert.match(expired.body.message, /expired/i);

  // Well-signed token for a user id that does not exist.
  const missingUserToken = signToken(new mongoose.Types.ObjectId().toString());
  const missingUser = await request(app)
    .get("/api/auth/me")
    .set("Cookie", cookieHeader(AUTH_COOKIE, missingUserToken));
  assert.equal(missingUser.status, 401);
  assert.match(missingUser.body.message, /no longer exists/i);

  // Token whose subject is not a MongoDB ObjectId.
  const badSubjectToken = jwt.sign({ sub: "not-an-object-id" }, TEST_JWT_SECRET, {
    expiresIn: "1h",
  });
  await request(app)
    .get("/api/auth/me")
    .set("Cookie", cookieHeader(AUTH_COOKIE, badSubjectToken))
    .expect(401);

  // Token without a subject claim.
  const noSubjectToken = jwt.sign({ userId }, TEST_JWT_SECRET, {
    expiresIn: "1h",
  });
  await request(app)
    .get("/api/auth/me")
    .set("Cookie", cookieHeader(AUTH_COOKIE, noSubjectToken))
    .expect(401);
});

// ---------------------------------------------------------------------------
// Logout
// ---------------------------------------------------------------------------

test("logout requires CSRF, clears both cookies and ends the session", async () => {
  await User.create({
    name: "Logout User",
    email: "logout@example.com",
    passwordHash: await hashTestPassword(),
    role: "player",
    status: "active",
  });

  const agent = request.agent(app);
  const csrf = await fetchCsrf(agent);
  const login = await agent
    .post("/api/auth/login")
    .set("x-csrf-token", csrf)
    .send({ email: "logout@example.com", password: TEST_PASSWORD })
    .expect(200);
  const freshCsrf = login.body.data.csrfToken as string;

  // A cross-site logout without the header is rejected.
  const blocked = await agent.post("/api/auth/logout");
  assert.equal(blocked.status, 403);
  await agent.get("/api/auth/me").expect(200);

  const res = await agent
    .post("/api/auth/logout")
    .set("x-csrf-token", freshCsrf)
    .expect(200);

  assert.equal(res.body.success, true);
  assert.equal(res.body.data, null);

  const cookies = setCookies(res);
  const clearedAuth = cookies.find((cookie) =>
    cookie.startsWith(`${AUTH_COOKIE}=`),
  );
  const clearedCsrf = cookies.find((cookie) =>
    cookie.startsWith(`${CSRF_COOKIE}=`),
  );
  assert.ok(clearedAuth, "auth cookie should be cleared");
  assert.ok(clearedCsrf, "CSRF cookie should be cleared");
  assert.match(clearedAuth, /Expires=Thu, 01 Jan 1970/);
  assert.match(clearedCsrf, /Expires=Thu, 01 Jan 1970/);

  // The agent no longer sends a valid session cookie.
  await agent.get("/api/auth/me").expect(401);
});

// ---------------------------------------------------------------------------
// Google sign-in when not configured
// ---------------------------------------------------------------------------

test("POST /api/auth/google returns 503 when Google sign-in is not configured", async () => {
  const agent = request.agent(app);
  const csrf = await fetchCsrf(agent);

  const res = await postWithCsrf(
    agent,
    "/api/auth/google",
    { credential: "x".repeat(40) },
    csrf,
  );
  assert.equal(res.status, 503);
  assert.equal(res.body.success, false);
  assert.match(res.body.message, /not configured/i);
});

test("POST /api/auth/google validates the credential field", async () => {
  const agent = request.agent(app);
  const csrf = await fetchCsrf(agent);

  const missing = await postWithCsrf(agent, "/api/auth/google", {}, csrf);
  assert.equal(missing.status, 400);
  assert.ok(
    missing.body.errors.some(
      (error: { field: string }) => error.field === "credential",
    ),
  );

  const extra = await postWithCsrf(
    agent,
    "/api/auth/google",
    { credential: "x".repeat(40), role: "admin" },
    csrf,
  );
  assert.equal(extra.status, 400);
});
