import test, { after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import {
  AUTH_COOKIE,
  TEST_PASSWORD,
  assertNoSecrets,
  cookieHeader,
  fetchCsrf,
  findSetCookie,
  hashTestPassword,
  loginAs,
  signToken,
  startTestApp,
} from "./helpers.js";
import type { UserRole, UserStatus } from "../constants/user.js";

const ctx = await startTestApp();
after(async () => {
  await ctx.close();
});

const { app, models } = ctx;
const { User } = models;

async function createUser(options: {
  email: string;
  role: UserRole;
  status?: UserStatus;
  name?: string;
}): Promise<{ id: string; email: string }> {
  const user = await User.create({
    name: options.name ?? `${options.role} user`,
    email: options.email,
    passwordHash: await hashTestPassword(),
    role: options.role,
    status: options.status ?? "active",
  });
  return { id: user._id.toString(), email: user.email };
}

// ---------------------------------------------------------------------------
// Login checks for blocked accounts
// ---------------------------------------------------------------------------

test("blocked users cannot log in with a correct password", async () => {
  await createUser({ email: "blocked-login@example.com", role: "player", status: "blocked" });

  const agent = request.agent(app);
  const csrf = await fetchCsrf(agent);

  const correct = await agent
    .post("/api/auth/login")
    .set("x-csrf-token", csrf)
    .send({ email: "blocked-login@example.com", password: TEST_PASSWORD });
  assert.equal(correct.status, 403);
  assert.equal(correct.body.success, false);
  assert.match(correct.body.message, /blocked/i);
  assert.equal(findSetCookie(correct, AUTH_COOKIE), undefined);

  // A wrong password still gets the generic 401 message.
  const wrong = await agent
    .post("/api/auth/login")
    .set("x-csrf-token", csrf)
    .send({ email: "blocked-login@example.com", password: "WrongPass123" });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.body.message, "Invalid email or password.");
});

// ---------------------------------------------------------------------------
// Role-protected dashboards
// ---------------------------------------------------------------------------

test("each role can access only its own dashboard placeholder", async () => {
  await createUser({ email: "player@guard.test", role: "player" });
  await createUser({ email: "owner@guard.test", role: "owner" });
  await createUser({ email: "admin@guard.test", role: "admin" });

  const expectedTitles: Record<UserRole, string> = {
    player: "Player dashboard",
    owner: "Owner dashboard",
    admin: "Admin dashboard",
  };
  const roles: UserRole[] = ["player", "owner", "admin"];

  for (const role of roles) {
    const { agent } = await loginAs(app, `${role}@guard.test`);

    for (const targetRole of roles) {
      const res = await agent.get(`/api/dashboard/${targetRole}`);
      if (targetRole === role) {
        assert.equal(res.status, 200, `${role} should access ${targetRole}`);
        assert.equal(res.body.success, true);
        assert.equal(res.body.data.role, role);
        assert.equal(res.body.data.title, expectedTitles[role]);
        assert.ok(Array.isArray(res.body.data.upcoming));
        assert.equal(res.body.data.user.email, `${role}@guard.test`);
        assertNoSecrets(res.body.data.user as Record<string, unknown>);
      } else {
        assert.equal(
          res.status,
          403,
          `${role} must NOT access ${targetRole}, got ${res.status}`,
        );
        assert.equal(res.body.success, false);
        assert.match(res.body.message, /do not have permission/i);
      }
    }
  }
});

test("unauthenticated requests to dashboards return 401", async () => {
  for (const role of ["player", "owner", "admin"]) {
    const res = await request(app).get(`/api/dashboard/${role}`);
    assert.equal(res.status, 401, `guest should get 401 for /${role}`);
    assert.equal(res.body.success, false);
    assert.match(res.body.message, /not logged in/i);
  }
});

test("invalid and expired tokens are rejected on protected dashboards", async () => {
  const player = await createUser({ email: "token-player@guard.test", role: "player" });

  const garbage = await request(app)
    .get("/api/dashboard/player")
    .set("Cookie", cookieHeader(AUTH_COOKIE, "garbage-token"));
  assert.equal(garbage.status, 401);

  const expired = signToken(player.id, undefined, -10);
  const expiredRes = await request(app)
    .get("/api/dashboard/player")
    .set("Cookie", cookieHeader(AUTH_COOKIE, expired));
  assert.equal(expiredRes.status, 401);
  assert.match(expiredRes.body.message, /expired/i);
});

// ---------------------------------------------------------------------------
// Blocked users with existing tokens
// ---------------------------------------------------------------------------

test("a blocked user with an existing valid token is rejected everywhere", async () => {
  const blocked = await createUser({
    email: "blocked-token@guard.test",
    role: "admin",
    status: "blocked",
  });

  const token = signToken(blocked.id);

  const me = await request(app)
    .get("/api/auth/me")
    .set("Cookie", cookieHeader(AUTH_COOKIE, token));
  assert.equal(me.status, 403);
  assert.match(me.body.message, /blocked/i);

  const dashboard = await request(app)
    .get("/api/dashboard/admin")
    .set("Cookie", cookieHeader(AUTH_COOKIE, token));
  assert.equal(dashboard.status, 403);
  assert.match(dashboard.body.message, /blocked/i);
});

test("blocking an account after login immediately invalidates its session", async () => {
  const player = await createUser({ email: "block-later@guard.test", role: "player" });
  const { agent } = await loginAs(app, player.email);

  await agent.get("/api/auth/me").expect(200);
  await agent.get("/api/dashboard/player").expect(200);

  // An admin blocks the user in the database while the JWT is still valid.
  await User.updateOne({ _id: player.id }, { $set: { status: "blocked" } });

  const me = await agent.get("/api/auth/me");
  assert.equal(me.status, 403);
  assert.match(me.body.message, /blocked/i);

  const dashboard = await agent.get("/api/dashboard/player");
  assert.equal(dashboard.status, 403);

  // Logout still works for a blocked user so the browser can clear cookies.
  const csrf = await fetchCsrf(agent);
  await agent.post("/api/auth/logout").set("x-csrf-token", csrf).expect(200);
});

// ---------------------------------------------------------------------------
// Roles always come from the database, not from the JWT
// ---------------------------------------------------------------------------

test("role changes in the database take effect without issuing a new token", async () => {
  const user = await createUser({ email: "promote@guard.test", role: "player" });
  const { agent } = await loginAs(app, user.email);

  await agent.get("/api/dashboard/player").expect(200);
  await agent.get("/api/dashboard/owner").expect(403);

  await User.updateOne({ _id: user.id }, { $set: { role: "owner" } });

  const ownerDashboard = await agent.get("/api/dashboard/owner").expect(200);
  assert.equal(ownerDashboard.body.data.role, "owner");

  const oldDashboard = await agent.get("/api/dashboard/player");
  assert.equal(oldDashboard.status, 403);

  const me = await agent.get("/api/auth/me").expect(200);
  assert.equal(me.body.data.user.role, "owner");
});

test("deleting an account immediately invalidates its existing session", async () => {
  const user = await createUser({ email: "deleted@guard.test", role: "owner" });
  const { agent } = await loginAs(app, user.email);

  await agent.get("/api/dashboard/owner").expect(200);
  await User.deleteOne({ _id: user.id });

  const me = await agent.get("/api/auth/me");
  assert.equal(me.status, 401);
  assert.match(me.body.message, /no longer exists/i);

  await agent.get("/api/dashboard/owner").expect(401);
});

// ---------------------------------------------------------------------------
// Public registration only ever creates players
// ---------------------------------------------------------------------------

test("a freshly registered account can only open the player dashboard", async () => {
  const agent = request.agent(app);
  const csrf = await fetchCsrf(agent);

  const res = await agent
    .post("/api/auth/register")
    .set("x-csrf-token", csrf)
    .send({
      name: "Fresh Player",
      email: "fresh-player@guard.test",
      password: TEST_PASSWORD,
    })
    .expect(201);

  assert.equal(res.body.data.user.role, "player");
  const freshCsrf = res.body.data.csrfToken as string;

  await agent.get("/api/dashboard/player").expect(200);
  await agent.get("/api/dashboard/owner").expect(403);
  await agent.get("/api/dashboard/admin").expect(403);

  // The new session's rotated CSRF token is usable for authenticated POSTs.
  await agent
    .post("/api/auth/logout")
    .set("x-csrf-token", freshCsrf)
    .expect(200);
  await agent.get("/api/dashboard/player").expect(401);
});
