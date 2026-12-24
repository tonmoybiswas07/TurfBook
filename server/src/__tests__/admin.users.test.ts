/**
 * Stage 6 — admin user management tests.
 *
 * Covers the access rules (admin only), server-side search/filter/pagination,
 * the safe user shape, role changes, block/unblock, the self-protection rules
 * and the audit log line every administrative action must write.
 */
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import {
  assertNoSecrets,
  fetchCsrf,
  loginAs,
  startTestApp,
  type TestAgent,
} from "./helpers.js";
import { patchWithCsrf, dateKeyOffset } from "./bookingTestUtils.js";
import { createTestUser, insertTurf, type TestUser } from "./turfTestUtils.js";

const ctx = await startTestApp();
after(async () => {
  await ctx.close();
});

const { app, models } = ctx;
const { Slot, Booking } = models;

// ---------------------------------------------------------------------------
// Fixtures: 6 accounts (2 players, 2 owners, 2 admins... plus 1 more admin)
// ---------------------------------------------------------------------------

let admin1: TestUser;
let admin2: TestUser;
let alpha: TestUser;
let beta: TestUser;
let gamma: TestUser;
let delta: TestUser;

let admin1Agent: TestAgent;
let admin1Csrf: string;
let playerAgent: TestAgent;
let playerCsrf: string;
let ownerAgent: TestAgent;
let ownerCsrf: string;

before(async () => {
  // Created newest-last: the default list order is createdAt descending.
  admin1 = await createTestUser(ctx, {
    email: "first-admin@users.test",
    role: "admin",
    name: "First Admin",
  });
  admin2 = await createTestUser(ctx, {
    email: "second-admin@users.test",
    role: "admin",
    name: "Second Admin",
  });
  alpha = await createTestUser(ctx, {
    email: "alpha@users.test",
    role: "player",
    name: "Alpha Player",
  });
  beta = await createTestUser(ctx, {
    email: "beta@users.test",
    role: "player",
    name: "Beta Player",
    status: "blocked",
  });
  gamma = await createTestUser(ctx, {
    email: "gamma@users.test",
    role: "owner",
    name: "Gamma Owner",
  });
  delta = await createTestUser(ctx, {
    email: "delta@users.test",
    role: "owner",
    name: "Delta Owner",
  });

  // Give gamma a turf and alpha a booking so the detail counters are real.
  const turf = await insertTurf(ctx, gamma.id, { name: "Users Test Turf" });
  const slot = await Slot.create({
    turf: turf._id,
    date: new Date(`${dateKeyOffset(3)}T00:00:00.000Z`),
    startTime: "07:00",
    endTime: "08:00",
    price: 1000,
    status: "booked",
  });
  await Booking.create({
    user: alpha.id,
    turf: turf._id,
    slot: slot._id,
    status: "pending",
    totalAmount: 1000,
    currency: "INR",
  });

  ({ agent: admin1Agent, csrfToken: admin1Csrf } = await loginAs(
    app,
    admin1.email,
  ));
  ({ agent: playerAgent, csrfToken: playerCsrf } = await loginAs(app, alpha.email));
  ({ agent: ownerAgent, csrfToken: ownerCsrf } = await loginAs(app, gamma.email));
});

interface UserRow {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  avatarUrl: string | null;
  createdAt: string;
}

interface UserListData {
  users: UserRow[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
  summary: {
    total: number;
    players: number;
    owners: number;
    admins: number;
    active: number;
    blocked: number;
  };
}

async function fetchUsers(query = ""): Promise<UserListData> {
  const res = await admin1Agent
    .get(`/api/users/manage${query}`)
    .expect(200);
  assert.equal(res.body.success, true);
  return res.body.data as UserListData;
}

// ---------------------------------------------------------------------------
// Access rules
// ---------------------------------------------------------------------------

test("only admins can use the user management endpoints", async () => {
  const getEndpoints = [
    "/api/users/manage",
    `/api/users/manage/${alpha.id}`,
  ];
  const patchEndpoints = [
    { path: `/api/users/manage/${alpha.id}/role`, body: { role: "owner" } },
    { path: `/api/users/manage/${alpha.id}/status`, body: { status: "blocked" } },
  ];

  // Signed-in players and owners: 403 before any query runs.
  for (const role of [
    { agent: playerAgent, csrf: playerCsrf, label: "player" },
    { agent: ownerAgent, csrf: ownerCsrf, label: "owner" },
  ]) {
    for (const path of getEndpoints) {
      const res = await role.agent.get(path);
      assert.equal(res.status, 403, `${role.label} must not GET ${path}`);
      assert.equal(res.body.success, false);
    }

    for (const endpoint of patchEndpoints) {
      const res = await role.agent
        .patch(endpoint.path)
        .set("x-csrf-token", role.csrf)
        .send(endpoint.body);
      assert.equal(res.status, 403, `${role.label} must not PATCH ${endpoint.path}`);
      assert.equal(res.body.success, false);
    }
  }

  // Guests: 401 (with a valid CSRF token so the auth check is what answers).
  const guest = request.agent(app);
  const guestCsrf = await fetchCsrf(guest);

  for (const path of getEndpoints) {
    const res = await guest.get(path);
    assert.equal(res.status, 401, `guest must get 401 for ${path}`);
  }

  for (const endpoint of patchEndpoints) {
    const res = await guest
      .patch(endpoint.path)
      .set("x-csrf-token", guestCsrf)
      .send(endpoint.body);
    assert.equal(res.status, 401, `guest must get 401 for ${endpoint.path}`);
  }
});

// ---------------------------------------------------------------------------
// List: shape, summary, search, filters, pagination
// ---------------------------------------------------------------------------

test("admin user list returns safe shapes and summary counts", async () => {
  const data = await fetchUsers();

  assert.equal(data.users.length, 6);
  assert.equal(data.pagination.total, 6);
  assert.equal(data.pagination.page, 1);
  assert.equal(data.pagination.hasNextPage, false);
  assert.equal(data.pagination.hasPrevPage, false);

  assert.deepEqual(data.summary, {
    total: 6,
    players: 2,
    owners: 2,
    admins: 2,
    active: 5,
    blocked: 1,
  });

  for (const user of data.users) {
    assertNoSecrets(user as unknown as Record<string, unknown>);
    assert.equal(typeof user.id, "string");
    assert.equal(typeof user.createdAt, "string");
    // Newest first.
  }
  assert.equal(data.users[0].email, delta.email);
});

test("search matches name and email, and treats regex text literally", async () => {
  const byName = await fetchUsers("?search=alpha");
  assert.equal(byName.users.length, 1);
  assert.equal(byName.users[0].email, alpha.email);

  const byEmail = await fetchUsers("?search=GAMMA@users.test");
  assert.equal(byEmail.users.length, 1);
  assert.equal(byEmail.users[0].email, gamma.email);

  // ".*" is escaped, so it matches nothing instead of everything.
  const regexText = await fetchUsers("?search=.*");
  assert.equal(regexText.users.length, 0);
  assert.equal(regexText.pagination.total, 0);

  const noMatch = await fetchUsers("?search=nobody-here");
  assert.equal(noMatch.users.length, 0);
});

test("role and status filters narrow the list", async () => {
  const owners = await fetchUsers("?role=owner");
  assert.equal(owners.users.length, 2);
  assert.ok(owners.users.every((user) => user.role === "owner"));

  const blocked = await fetchUsers("?status=blocked");
  assert.equal(blocked.users.length, 1);
  assert.equal(blocked.users[0].email, beta.email);

  const blockedPlayers = await fetchUsers("?role=player&status=blocked");
  assert.equal(blockedPlayers.users.length, 1);
  assert.equal(blockedPlayers.users[0].email, beta.email);

  const activeAdmins = await fetchUsers("?role=admin&status=active");
  assert.equal(activeAdmins.users.length, 2);
});

test("pagination slices the list and reports accurate metadata", async () => {
  const firstPage = await fetchUsers("?limit=2&page=1");
  assert.equal(firstPage.users.length, 2);
  assert.deepEqual(
    {
      page: firstPage.pagination.page,
      total: firstPage.pagination.total,
      totalPages: firstPage.pagination.totalPages,
      hasNextPage: firstPage.pagination.hasNextPage,
      hasPrevPage: firstPage.pagination.hasPrevPage,
    },
    { page: 1, total: 6, totalPages: 3, hasNextPage: true, hasPrevPage: false },
  );

  const lastPage = await fetchUsers("?limit=2&page=3");
  assert.equal(lastPage.users.length, 2);
  assert.equal(lastPage.pagination.hasNextPage, false);
  assert.equal(lastPage.pagination.hasPrevPage, true);

  // The two pages never overlap.
  const firstIds = firstPage.users.map((user) => user.id);
  const lastIds = lastPage.users.map((user) => user.id);
  assert.equal(firstIds.filter((id) => lastIds.includes(id)).length, 0);
});

test("invalid list parameters are rejected with 400", async () => {
  const cases = ["?role=sudo", "?status=inactive", "?page=0", "?limit=999", "?unknown=1"];

  for (const query of cases) {
    const res = await admin1Agent.get(`/api/users/manage${query}`);
    assert.equal(res.status, 400, `${query} should be rejected`);
    assert.equal(res.body.success, false);
    assert.equal(res.body.message, "Validation failed");
  }
});

// ---------------------------------------------------------------------------
// Detail
// ---------------------------------------------------------------------------

test("user detail exposes only safe fields plus cheap counters", async () => {
  const ownerRes = await admin1Agent
    .get(`/api/users/manage/${gamma.id}`)
    .expect(200);
  const owner = ownerRes.body.data.user as UserRow & {
    bookingCount: number;
    turfCount: number;
  };

  assertNoSecrets(owner as unknown as Record<string, unknown>);
  assert.equal(owner.id, gamma.id);
  assert.equal(owner.role, "owner");
  assert.equal(owner.turfCount, 1);
  assert.equal(owner.bookingCount, 0);

  const playerRes = await admin1Agent
    .get(`/api/users/manage/${alpha.id}`)
    .expect(200);
  const player = playerRes.body.data.user as UserRow & {
    bookingCount: number;
    turfCount: number;
  };
  assert.equal(player.bookingCount, 1);
  assert.equal(player.turfCount, 0);
});

test("user detail rejects unknown and malformed ids", async () => {
  const missing = await admin1Agent.get(
    "/api/users/manage/000000000000000000000000",
  );
  assert.equal(missing.status, 404);
  assert.match(missing.body.message, /not found/i);

  const malformed = await admin1Agent.get("/api/users/manage/not-an-id");
  assert.equal(malformed.status, 400);
  assert.equal(malformed.body.message, "Validation failed");
});

// ---------------------------------------------------------------------------
// Role changes
// ---------------------------------------------------------------------------

test("an admin can change another user's role", async () => {
  const res = await patchWithCsrf(
    admin1Agent,
    `/api/users/manage/${alpha.id}/role`,
    { role: "owner" },
    admin1Csrf,
  ).expect(200);

  const updated = res.body.data.user as UserRow;
  assert.equal(updated.role, "owner");
  assert.equal(updated.email, alpha.email);
  assertNoSecrets(updated as unknown as Record<string, unknown>);
});

test("a role change takes effect on the target's existing session", async () => {
  // alpha was promoted in the previous test without logging in again.
  await playerAgent.get("/api/dashboard/owner").expect(200);
  const oldDashboard = await playerAgent.get("/api/dashboard/player");
  assert.equal(oldDashboard.status, 403);

  const me = await playerAgent.get("/api/auth/me").expect(200);
  assert.equal(me.body.data.user.role, "owner");
});

test("admins cannot change their own role", async () => {
  const res = await patchWithCsrf(
    admin1Agent,
    `/api/users/manage/${admin1.id}/role`,
    { role: "player" },
    admin1Csrf,
  );

  assert.equal(res.status, 409);
  assert.match(res.body.message, /your own role/i);
});

test("redundant or unknown role values are rejected", async () => {
  // Same role as the target already has.
  const same = await patchWithCsrf(
    admin1Agent,
    `/api/users/manage/${alpha.id}/role`,
    { role: "owner" },
    admin1Csrf,
  );
  assert.equal(same.status, 409);
  assert.match(same.body.message, /already/i);

  // Not one of the three roles.
  const invalid = await patchWithCsrf(
    admin1Agent,
    `/api/users/manage/${delta.id}/role`,
    { role: "sudo" },
    admin1Csrf,
  );
  assert.equal(invalid.status, 400);

  // Extra keys are rejected, so a role change can never also block someone.
  const extra = await patchWithCsrf(
    admin1Agent,
    `/api/users/manage/${delta.id}/role`,
    { role: "admin", status: "blocked" },
    admin1Csrf,
  );
  assert.equal(extra.status, 400);

  const untouched = await admin1Agent
    .get(`/api/users/manage/${delta.id}`)
    .expect(200);
  const body = untouched.body.data.user as UserRow;
  assert.equal(body.role, "owner");
  assert.equal(body.status, "active");
});

// ---------------------------------------------------------------------------
// Block / unblock
// ---------------------------------------------------------------------------

test("an admin can block and unblock another account", async () => {
  const ownerLogin = await loginAs(app, delta.email);
  await ownerLogin.agent.get("/api/auth/me").expect(200);

  const blocked = await patchWithCsrf(
    admin1Agent,
    `/api/users/manage/${delta.id}/status`,
    { status: "blocked" },
    admin1Csrf,
  ).expect(200);
  assert.equal((blocked.body.data.user as UserRow).status, "blocked");

  // The existing session dies immediately — status is read from MongoDB.
  const me = await ownerLogin.agent.get("/api/auth/me");
  assert.equal(me.status, 403);
  assert.match(me.body.message, /blocked/i);
  await ownerLogin.agent.get("/api/dashboard/owner").expect(403);

  // Logging in again is refused too.
  const relogin = await loginAs(app, delta.email).catch(() => null);
  assert.equal(relogin, null, "a blocked account must not be able to log in");

  const unblocked = await patchWithCsrf(
    admin1Agent,
    `/api/users/manage/${delta.id}/status`,
    { status: "active" },
    admin1Csrf,
  ).expect(200);
  assert.equal((unblocked.body.data.user as UserRow).status, "active");

  const restored = await loginAs(app, delta.email);
  await restored.agent.get("/api/dashboard/owner").expect(200);
});

test("an admin cannot block their own account", async () => {
  const res = await patchWithCsrf(
    admin1Agent,
    `/api/users/manage/${admin1.id}/status`,
    { status: "blocked" },
    admin1Csrf,
  );

  assert.equal(res.status, 409);
  assert.match(res.body.message, /your own/i);

  // The admin is still active and still in control.
  await admin1Agent.get("/api/dashboard/admin").expect(200);
});

test("blocking an already-blocked account or unknown ids fails cleanly", async () => {
  const already = await patchWithCsrf(
    admin1Agent,
    `/api/users/manage/${beta.id}/status`,
    { status: "blocked" },
    admin1Csrf,
  );
  assert.equal(already.status, 409);
  assert.match(already.body.message, /already blocked/i);

  const missing = await patchWithCsrf(
    admin1Agent,
    "/api/users/manage/000000000000000000000000/status",
    { status: "blocked" },
    admin1Csrf,
  );
  assert.equal(missing.status, 404);

  const invalidStatus = await patchWithCsrf(
    admin1Agent,
    `/api/users/manage/${beta.id}/status`,
    { status: "inactive" },
    admin1Csrf,
  );
  assert.equal(invalidStatus.status, 400);
});

test("a blocked admin loses the admin endpoints immediately", async () => {
  const secondAdmin = await loginAs(app, admin2.email);
  await secondAdmin.agent.get("/api/dashboard/admin").expect(200);

  await patchWithCsrf(
    admin1Agent,
    `/api/users/manage/${admin2.id}/status`,
    { status: "blocked" },
    admin1Csrf,
  ).expect(200);

  const list = await secondAdmin.agent.get("/api/users/manage");
  assert.equal(list.status, 403);
  assert.match(list.body.message, /blocked/i);

  await patchWithCsrf(
    admin1Agent,
    `/api/users/manage/${admin2.id}/status`,
    { status: "active" },
    admin1Csrf,
  ).expect(200);
  await secondAdmin.agent.get("/api/users/manage").expect(200);
});

// ---------------------------------------------------------------------------
// Registration can never create an admin
// ---------------------------------------------------------------------------

test("public registration rejects any attempt to set a role or status", async () => {
  const agent = request.agent(app);
  const csrfRes = await agent.get("/api/auth/csrf").expect(200);
  const csrf = csrfRes.body.data.csrfToken as string;

  for (const payload of [
    { name: "Sneaky Admin", email: "sneaky-admin@users.test", password: "Password123", role: "admin" },
    { name: "Sneaky Blocked", email: "sneaky-blocked@users.test", password: "Password123", status: "blocked" },
  ]) {
    const res = await agent
      .post("/api/auth/register")
      .set("x-csrf-token", csrf)
      .send(payload);

    assert.equal(res.status, 400, JSON.stringify(payload));
    assert.equal(res.body.success, false);
  }

  // Nothing was created behind the scenes.
  const created = await models.User.findOne({ email: "sneaky-admin@users.test" });
  assert.equal(created, null);
});

// ---------------------------------------------------------------------------
// Audit log
// ---------------------------------------------------------------------------

test("administrative actions are written to the server log", async () => {
  const lines: string[] = [];
  const originalInfo = console.info;
  console.info = (...args: unknown[]) => {
    lines.push(args.map(String).join(" "));
  };

  try {
    await patchWithCsrf(
      admin1Agent,
      `/api/users/manage/${gamma.id}/role`,
      { role: "player" },
      admin1Csrf,
    ).expect(200);

    await patchWithCsrf(
      admin1Agent,
      `/api/users/manage/${gamma.id}/status`,
      { status: "blocked" },
      admin1Csrf,
    ).expect(200);
  } finally {
    console.info = originalInfo;
  }

  assert.equal(lines.length, 2);
  assert.match(lines[0], /^\[admin\]/);
  assert.ok(lines[0].includes(admin1.email));
  assert.ok(lines[0].includes(gamma.email));
  assert.ok(lines[0].includes("changed role"));
  assert.match(lines[1], /^\[admin\]/);
  assert.ok(lines[1].includes("blocked"));
});
