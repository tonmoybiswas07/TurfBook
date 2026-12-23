import test, { after, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import {
  OAuth2Client,
  type LoginTicket,
  type VerifyIdTokenOptions,
} from "google-auth-library";
import {
  AUTH_COOKIE,
  TEST_PASSWORD,
  assertNoSecrets,
  fetchCsrf,
  findSetCookie,
  hashTestPassword,
  loginAs,
  postWithCsrf,
  startTestApp,
} from "./helpers.js";

const GOOGLE_CLIENT_ID = "test-google-client-id.apps.googleusercontent.com";

// A real client id is required for the configured Google flow; the token
// verification itself is mocked because tests have no live Google account.
const ctx = await startTestApp({ GOOGLE_CLIENT_ID });
after(async () => {
  await ctx.close();
});

const { app, models } = ctx;
const { User } = models;

const verifyCalls: VerifyIdTokenOptions[] = [];

/**
 * Replaces Google's network call with a fake payload.
 * Pass an Error to simulate an invalid / expired / wrong-audience token.
 */
function mockGoogleVerification(
  payload: Record<string, unknown> | Error | null,
): void {
  const implementation = async (options: VerifyIdTokenOptions) => {
    verifyCalls.push(options);
    if (payload instanceof Error) throw payload;
    return {
      getPayload: () => payload,
    } as unknown as LoginTicket;
  };

  mock.method(
    OAuth2Client.prototype,
    "verifyIdToken",
    implementation as unknown as OAuth2Client["verifyIdToken"],
  );
}

afterEach(() => {
  mock.restoreAll();
  verifyCalls.length = 0;
});

// ---------------------------------------------------------------------------
// New and returning Google users
// ---------------------------------------------------------------------------

test("Google login creates an active player after server-side token verification", async () => {
  mockGoogleVerification({
    sub: "google-sub-new",
    email: "Google.New@Gmail.com",
    email_verified: true,
    name: "Google New",
    picture: "https://example.com/avatar.png",
    // Custom claims must be ignored: role always comes from the server.
    role: "admin",
  });

  const agent = request.agent(app);
  const csrf = await fetchCsrf(agent);
  const res = await postWithCsrf(
    agent,
    "/api/auth/google",
    { credential: "fake-google-id-token-value" },
    csrf,
  ).expect(200);

  assert.equal(res.body.success, true);
  assert.equal(res.body.message, "Account created with Google");
  assert.equal(res.body.data.isNewUser, true);

  const user = res.body.data.user as Record<string, unknown>;
  assert.equal(user.email, "google.new@gmail.com");
  assert.equal(user.name, "Google New");
  assert.equal(user.role, "player");
  assert.equal(user.status, "active");
  assert.equal(user.avatarUrl, "https://example.com/avatar.png");
  assertNoSecrets(user);

  // Verification ran on the server with our client id as the audience.
  assert.equal(verifyCalls.length, 1);
  assert.equal(verifyCalls[0].idToken, "fake-google-id-token-value");
  assert.equal(verifyCalls[0].audience, GOOGLE_CLIENT_ID);

  // Session cookies were issued and the CSRF token was rotated.
  assert.match(findSetCookie(res, AUTH_COOKIE) ?? "", /HttpOnly/i);
  assert.match(res.body.data.csrfToken, /^[a-f0-9]{64}$/);
  assert.notEqual(res.body.data.csrfToken, csrf);

  const stored = await User.findOne({ email: "google.new@gmail.com" }).select(
    "+googleId +passwordHash",
  );
  assert.ok(stored);
  assert.equal(stored.googleId, "google-sub-new");
  assert.equal(stored.role, "player");
  assert.equal(stored.passwordHash, undefined);

  const me = await agent.get("/api/auth/me").expect(200);
  assert.equal(me.body.data.user.email, "google.new@gmail.com");
});

test("a returning Google user is logged in without creating a duplicate", async () => {
  mockGoogleVerification({
    sub: "google-sub-returning",
    email: "returning@example.com",
    email_verified: true,
    name: "Returning User",
  });

  const first = request.agent(app);
  const firstCsrf = await fetchCsrf(first);
  const created = await postWithCsrf(
    first,
    "/api/auth/google",
    { credential: "first-google-credential" },
    firstCsrf,
  ).expect(200);
  assert.equal(created.body.data.isNewUser, true);
  const userId = created.body.data.user.id as string;

  const second = request.agent(app);
  const secondCsrf = await fetchCsrf(second);
  const res = await postWithCsrf(
    second,
    "/api/auth/google",
    { credential: "second-google-credential" },
    secondCsrf,
  ).expect(200);

  assert.equal(res.body.data.isNewUser, false);
  assert.equal(res.body.message, "Logged in with Google");
  assert.equal(res.body.data.user.id, userId);
  assert.equal(await User.countDocuments({ email: "returning@example.com" }), 1);
  assert.equal(verifyCalls.length, 2);
});

test("Google name falls back to the email prefix when Google sends no name", async () => {
  mockGoogleVerification({
    sub: "google-sub-noname",
    email: "noname.player@example.com",
    email_verified: true,
  });

  const agent = request.agent(app);
  const csrf = await fetchCsrf(agent);
  const res = await postWithCsrf(
    agent,
    "/api/auth/google",
    { credential: "valid-google-credential" },
    csrf,
  ).expect(200);

  assert.equal(res.body.data.user.name, "noname.player");
  assert.equal(res.body.data.user.avatarUrl, null);
});

// ---------------------------------------------------------------------------
// Linking an existing email/password account
// ---------------------------------------------------------------------------

test("Google login links an existing email/password account with a verified email", async () => {
  const existing = await User.create({
    name: "Email User",
    email: "link@example.com",
    passwordHash: await hashTestPassword(),
    role: "player",
    status: "active",
  });

  mockGoogleVerification({
    sub: "google-sub-link",
    email: "LINK@example.com",
    email_verified: true,
    name: "Google Display Name",
    picture: "https://example.com/link.png",
  });

  const agent = request.agent(app);
  const csrf = await fetchCsrf(agent);
  const res = await postWithCsrf(
    agent,
    "/api/auth/google",
    { credential: "valid-google-credential" },
    csrf,
  ).expect(200);

  assert.equal(res.body.data.isNewUser, false);
  assert.equal(res.body.data.user.id, existing._id.toString());
  assert.equal(res.body.data.user.name, "Email User");
  assert.equal(res.body.data.user.avatarUrl, "https://example.com/link.png");
  assertNoSecrets(res.body.data.user as Record<string, unknown>);

  const stored = await User.findById(existing._id).select(
    "+googleId +passwordHash",
  );
  assert.equal(stored?.googleId, "google-sub-link");
  assert.ok(stored?.passwordHash?.startsWith("$2"));
  assert.equal(await User.countDocuments({ email: "link@example.com" }), 1);

  // Password login still works, and now finds the same account.
  const passwordLogin = await loginAs(app, "link@example.com", TEST_PASSWORD);
  assert.equal(passwordLogin.user.id, existing._id.toString());
});

// ---------------------------------------------------------------------------
// Rejected Google tokens and payloads
// ---------------------------------------------------------------------------

test("Google login rejects tokens that fail verification", async () => {
  mockGoogleVerification(new Error("Wrong number of segments in token"));
  const usersBefore = await User.countDocuments();

  const agent = request.agent(app);
  const csrf = await fetchCsrf(agent);
  const res = await postWithCsrf(
    agent,
    "/api/auth/google",
    { credential: "invalid-google-credential" },
    csrf,
  );

  assert.equal(res.status, 401);
  assert.equal(res.body.success, false);
  assert.equal(res.body.message, "Google sign-in failed. Please try again.");
  // Internal library error details are not leaked.
  assert.doesNotMatch(res.body.message, /segments/i);
  assert.equal(findSetCookie(res, AUTH_COOKIE), undefined);
  assert.equal(await User.countDocuments(), usersBefore);
});

test("Google login rejects a payload without sub or email", async () => {
  mockGoogleVerification({ sub: "google-sub-noemail", email_verified: true });

  const agent = request.agent(app);
  const csrf = await fetchCsrf(agent);
  const res = await postWithCsrf(
    agent,
    "/api/auth/google",
    { credential: "credential-with-missing-email" },
    csrf,
  );

  assert.equal(res.status, 401);
  assert.match(res.body.message, /incomplete account information/i);

  mockGoogleVerification({ getPayload: () => null });
  const empty = await postWithCsrf(
    agent,
    "/api/auth/google",
    { credential: "credential-with-no-payload" },
    csrf,
  );
  assert.equal(empty.status, 401);
});

test("Google login rejects unverified Google emails", async () => {
  mockGoogleVerification({
    sub: "google-sub-unverified",
    email: "unverified@example.com",
    email_verified: false,
    name: "Unverified User",
  });

  const agent = request.agent(app);
  const csrf = await fetchCsrf(agent);
  const res = await postWithCsrf(
    agent,
    "/api/auth/google",
    { credential: "valid-google-credential" },
    csrf,
  );

  assert.equal(res.status, 401);
  assert.match(res.body.message, /not verified/i);
  assert.equal(findSetCookie(res, AUTH_COOKIE), undefined);
  assert.equal(await User.countDocuments({ email: "unverified@example.com" }), 0);
});

test("Google login is not used to take over an unverified email", async () => {
  mockGoogleVerification({
    sub: "google-sub-null-flag",
    email: "nullflag@example.com",
    // Missing email_verified is treated as unverified.
  });

  const agent = request.agent(app);
  const csrf = await fetchCsrf(agent);
  const res = await postWithCsrf(
    agent,
    "/api/auth/google",
    { credential: "valid-google-credential" },
    csrf,
  );

  assert.equal(res.status, 401);
  assert.equal(await User.countDocuments({ email: "nullflag@example.com" }), 0);
});

test("blocked Google users and blocked linked accounts cannot sign in", async () => {
  await User.create({
    name: "Blocked Google",
    email: "blocked-google@example.com",
    googleId: "google-sub-blocked",
    role: "player",
    status: "blocked",
  });

  mockGoogleVerification({
    sub: "google-sub-blocked",
    email: "blocked-google@example.com",
    email_verified: true,
  });

  const agent = request.agent(app);
  const csrf = await fetchCsrf(agent);

  const googleUser = await postWithCsrf(
    agent,
    "/api/auth/google",
    { credential: "valid-google-credential" },
    csrf,
  );
  assert.equal(googleUser.status, 403);
  assert.match(googleUser.body.message, /blocked/i);
  assert.equal(findSetCookie(googleUser, AUTH_COOKIE), undefined);

  // An existing blocked email/password account is not linked or logged in.
  await User.create({
    name: "Blocked Email",
    email: "blocked-email@example.com",
    passwordHash: await hashTestPassword(),
    role: "owner",
    status: "blocked",
  });

  mock.restoreAll();
  mockGoogleVerification({
    sub: "google-sub-blocked-email",
    email: "blocked-email@example.com",
    email_verified: true,
  });

  const emailUser = await postWithCsrf(
    agent,
    "/api/auth/google",
    { credential: "valid-google-credential" },
    csrf,
  );
  assert.equal(emailUser.status, 403);
  assert.match(emailUser.body.message, /blocked/i);

  const blockedEmail = await User.findOne({ email: "blocked-email@example.com" }).select(
    "+googleId",
  );
  assert.equal(blockedEmail?.googleId, undefined);
});

test("POST /api/auth/google validates the body strictly", async () => {
  const agent = request.agent(app);
  const csrf = await fetchCsrf(agent);

  const missing = await postWithCsrf(agent, "/api/auth/google", {}, csrf);
  assert.equal(missing.status, 400);
  assert.ok(
    missing.body.errors.some(
      (error: { field: string }) => error.field === "credential",
    ),
  );

  const short = await postWithCsrf(
    agent,
    "/api/auth/google",
    { credential: "too-short" },
    csrf,
  );
  assert.equal(short.status, 400);

  const withRole = await postWithCsrf(
    agent,
    "/api/auth/google",
    { credential: "x".repeat(40), role: "admin" },
    csrf,
  );
  assert.equal(withRole.status, 400);

  // Validation failed, so Google verification was never called.
  assert.equal(verifyCalls.length, 0);
});
