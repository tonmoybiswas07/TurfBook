import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import {
  fetchCsrf,
  loginAs,
  postWithCsrf,
  startTestApp,
  type TestAgent,
} from "./helpers.js";
import {
  createTestUser,
  validTurfBody,
  type TestUser,
} from "./turfTestUtils.js";

const ctx = await startTestApp();
after(async () => {
  await ctx.close();
});

const { app, models } = ctx;
const { Turf, User } = models;

let ownerA: TestUser;
let ownerB: TestUser;
let admin: TestUser;
let player: TestUser;
let ownerAAgent: TestAgent;
let ownerBAgent: TestAgent;
let adminAgent: TestAgent;
let playerAgent: TestAgent;
let ownerACsrf: string;
let ownerBCsrf: string;
let adminCsrf: string;
let playerCsrf: string;

before(async () => {
  ownerA = await createTestUser(ctx, {
    email: "owner-a@turf-crud.test",
    role: "owner",
    name: "Owner A",
  });
  ownerB = await createTestUser(ctx, {
    email: "owner-b@turf-crud.test",
    role: "owner",
    name: "Owner B",
  });
  admin = await createTestUser(ctx, {
    email: "admin@turf-crud.test",
    role: "admin",
    name: "Admin User",
  });
  player = await createTestUser(ctx, {
    email: "player@turf-crud.test",
    role: "player",
    name: "Player User",
  });

  ({ agent: ownerAAgent, csrfToken: ownerACsrf } = await loginAs(app, ownerA.email));
  ({ agent: ownerBAgent, csrfToken: ownerBCsrf } = await loginAs(app, ownerB.email));
  ({ agent: adminAgent, csrfToken: adminCsrf } = await loginAs(app, admin.email));
  ({ agent: playerAgent, csrfToken: playerCsrf } = await loginAs(app, player.email));
});

/** Creates a turf through the real API as owner A. */
async function createTurfViaApi(
  overrides: Record<string, unknown> = {},
): Promise<Record<string, unknown>> {
  const res = await postWithCsrf(
    ownerAAgent,
    "/api/turfs",
    validTurfBody({ name: `Turf ${Date.now()} ${Math.random()}`, ...overrides }),
    ownerACsrf,
  );
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.data.turf as Record<string, unknown>;
}

// ---------------------------------------------------------------------------
// Public browsing
// ---------------------------------------------------------------------------

test("public list and detail only show active turfs with safe shapes", async () => {
  const active = await createTurfViaApi({
    name: "Public Active Turf",
    isActive: true,
  });
  const hidden = await createTurfViaApi({
    name: "Public Hidden Turf",
    isActive: false,
  });

  const list = await request(app).get("/api/turfs").expect(200);
  assert.equal(list.body.success, true);
  assert.ok(Array.isArray(list.body.data.turfs));
  assert.equal(list.body.data.pagination.page, 1);
  assert.equal(list.body.data.pagination.limit, 12);
  assert.equal(typeof list.body.data.pagination.total, "number");

  const ids = list.body.data.turfs.map((turf: { id: string }) => turf.id);
  assert.ok(ids.includes(active.id as string), "active turf should be listed");
  assert.ok(!ids.includes(hidden.id as string), "inactive turf must be hidden");

  const listed = list.body.data.turfs.find(
    (turf: { id: string }) => turf.id === active.id,
  );
  assert.deepEqual(listed.owner, { id: ownerA.id, name: ownerA.name });
  assert.equal(listed.isActive, true);
  assert.ok(!("__v" in listed));
  assert.ok(!("passwordHash" in listed.owner));
  assert.ok(!("email" in listed.owner));

  // Public detail works without any session.
  const detail = await request(app).get(`/api/turfs/${active.id}`).expect(200);
  assert.equal(detail.body.success, true);
  assert.equal(detail.body.data.turf.name, "Public Active Turf");
  assert.deepEqual(detail.body.data.turf.owner, {
    id: ownerA.id,
    name: ownerA.name,
  });

  // A hidden turf is indistinguishable from a missing one for the public.
  const hiddenDetail = await request(app).get(`/api/turfs/${hidden.id}`);
  assert.equal(hiddenDetail.status, 404);
  assert.equal(hiddenDetail.body.success, false);
  assert.equal(hiddenDetail.body.message, "Turf not found.");

  // A valid id that does not exist also returns 404.
  const missing = await request(app).get("/api/turfs/64b7f1c2a1b2c3d4e5f60718");
  assert.equal(missing.status, 404);
  assert.equal(missing.body.success, false);
});

test("invalid turf ids are rejected with 400 on every id-based endpoint", async () => {
  const cases = [
    { method: "get" as const, path: "/api/turfs/not-an-id", agent: request(app) },
    { method: "get" as const, path: "/api/turfs/manage/123", agent: ownerAAgent },
    { method: "patch" as const, path: "/api/turfs/abc", agent: ownerAAgent },
    { method: "delete" as const, path: "/api/turfs/12345", agent: ownerAAgent },
  ];

  for (const item of cases) {
    const req = item.agent[item.method](item.path);
    if (item.method !== "get") req.set("x-csrf-token", ownerACsrf);
    const res = await req.send({ name: "Should not save" });
    assert.equal(res.status, 400, `${item.method} ${item.path}`);
    assert.equal(res.body.success, false);
    assert.equal(res.body.message, "Validation failed");
    assert.ok(
      res.body.errors.some(
        (issue: { field: string }) =>
          issue.field === "id" || issue.field === "params.id",
      ),
      `expected an id error, got ${JSON.stringify(res.body.errors)}`,
    );
  }
});

// ---------------------------------------------------------------------------
// Authentication, CSRF and roles
// ---------------------------------------------------------------------------

test("guests cannot use management endpoints, but can browse public turfs", async () => {
  const guest = request.agent(app);
  const csrf = await fetchCsrf(guest);
  const someTurf = await createTurfViaApi({ name: "Guest Visibility Turf" });
  const id = someTurf.id as string;

  const manageList = await guest.get("/api/turfs/manage");
  assert.equal(manageList.status, 401);
  assert.equal(manageList.body.success, false);

  const manageDetail = await guest.get(`/api/turfs/manage/${id}`);
  assert.equal(manageDetail.status, 401);

  const create = await postWithCsrf(guest, "/api/turfs", validTurfBody(), csrf);
  assert.equal(create.status, 401);

  const update = await guest
    .patch(`/api/turfs/${id}`)
    .set("x-csrf-token", csrf)
    .send({ name: "Guest Edit" });
  assert.equal(update.status, 401);

  const remove = await guest
    .delete(`/api/turfs/${id}`)
    .set("x-csrf-token", csrf);
  assert.equal(remove.status, 401);

  // Public read endpoints do not need a session.
  await guest.get("/api/turfs").expect(200);
  await guest.get(`/api/turfs/${id}`).expect(200);
});

test("players are forbidden from every turf management endpoint", async () => {
  const existing = await createTurfViaApi({ name: "Player Target Turf" });
  const id = existing.id as string;

  const requests = [
    playerAgent.get("/api/turfs/manage"),
    playerAgent.get(`/api/turfs/manage/${id}`),
    postWithCsrf(playerAgent, "/api/turfs", validTurfBody(), playerCsrf),
    playerAgent
      .patch(`/api/turfs/${id}`)
      .set("x-csrf-token", playerCsrf)
      .send({ name: "Player Edit" }),
    playerAgent.delete(`/api/turfs/${id}`).set("x-csrf-token", playerCsrf),
  ];

  for (const res of await Promise.all(requests)) {
    assert.equal(res.status, 403, JSON.stringify(res.body));
    assert.equal(res.body.success, false);
    assert.match(res.body.message, /do not have permission/i);
  }

  // Nothing was created or changed.
  const turf = await Turf.findById(id);
  assert.equal(turf?.name, "Player Target Turf");
  assert.equal(await Turf.countDocuments({ name: "Green Field Arena" }), 0);

  // Players can still browse public listings.
  await playerAgent.get("/api/turfs").expect(200);
  await playerAgent.get(`/api/turfs/${id}`).expect(200);
});

test("CSRF protection applies to turf mutations", async () => {
  const existing = await createTurfViaApi({ name: "CSRF Target Turf" });
  const id = existing.id as string;
  const before = await Turf.countDocuments();

  const create = await ownerAAgent.post("/api/turfs").send(validTurfBody());
  assert.equal(create.status, 403);
  assert.match(create.body.message, /csrf/i);

  const update = await ownerAAgent
    .patch(`/api/turfs/${id}`)
    .send({ name: "CSRF Edit" });
  assert.equal(update.status, 403);
  assert.match(update.body.message, /csrf/i);

  const remove = await ownerAAgent.delete(`/api/turfs/${id}`);
  assert.equal(remove.status, 403);
  assert.match(remove.body.message, /csrf/i);

  assert.equal(await Turf.countDocuments(), before);
  assert.equal((await Turf.findById(id))?.name, "CSRF Target Turf");
});

test("a blocked owner loses turf management access immediately", async () => {
  const blockedOwner = await createTestUser(ctx, {
    email: "blocked-owner@turf-crud.test",
    role: "owner",
  });
  const session = await loginAs(app, blockedOwner.email);

  await postWithCsrf(
    session.agent,
    "/api/turfs",
    validTurfBody({ name: "Before Block Turf" }),
    session.csrfToken,
  ).expect(201);

  await User.updateOne({ _id: blockedOwner.id }, { $set: { status: "blocked" } });

  const list = await session.agent.get("/api/turfs/manage");
  assert.equal(list.status, 403);
  assert.match(list.body.message, /blocked/i);

  const create = await postWithCsrf(
    session.agent,
    "/api/turfs",
    validTurfBody({ name: "After Block Turf" }),
    session.csrfToken,
  );
  assert.equal(create.status, 403);
  assert.match(create.body.message, /blocked/i);

  assert.equal(await Turf.countDocuments({ name: "After Block Turf" }), 0);
});

// ---------------------------------------------------------------------------
// Create
// ---------------------------------------------------------------------------

test("an owner creates a turf and ownership comes from the session", async () => {
  const res = await postWithCsrf(
    ownerAAgent,
    "/api/turfs",
    validTurfBody({ name: "Owner Created Arena" }),
    ownerACsrf,
  );

  assert.equal(res.status, 201);
  assert.equal(res.body.success, true);
  assert.equal(res.body.message, "Turf created successfully");

  const turf = res.body.data.turf;
  assert.equal(turf.name, "Owner Created Arena");
  assert.equal(turf.owner.id, ownerA.id);
  assert.equal(turf.owner.name, ownerA.name);
  assert.equal(turf.pricePerHour, 1200);
  assert.deepEqual(turf.sports, ["football", "cricket"]);
  assert.equal(turf.isActive, true);
  assert.ok(turf.createdAt);
  assert.ok(turf.updatedAt);

  const saved = await Turf.findById(turf.id);
  assert.equal(saved?.owner.toString(), ownerA.id);
});

test("creating a turf applies sensible defaults for optional fields", async () => {
  const minimal = {
    name: "Minimal Turf",
    address: { line: "1 Park Lane", city: "Pune" },
    sports: ["football"],
    pricePerHour: 0,
  };

  const res = await postWithCsrf(ownerAAgent, "/api/turfs", minimal, ownerACsrf);
  assert.equal(res.status, 201, JSON.stringify(res.body));

  const turf = res.body.data.turf;
  assert.equal(turf.description, "");
  assert.equal(turf.openTime, "06:00");
  assert.equal(turf.closeTime, "23:00");
  assert.deepEqual(turf.amenities, []);
  assert.deepEqual(turf.images, []);
  assert.equal(turf.isActive, true);
  assert.equal(turf.pricePerHour, 0);
  assert.deepEqual(turf.address, { line: "1 Park Lane", city: "Pune" });
});

test("client-supplied owner fields and unknown keys are rejected", async () => {
  const before = await Turf.countDocuments();
  const rejectedKeys: Array<[string, unknown]> = [
    ["ownerId", ownerB.id],
    ["owner", ownerB.id],
    ["_id", ownerB.id],
    ["createdAt", "2020-01-01T00:00:00.000Z"],
    ["isFeatured", true],
  ];

  for (const [key, value] of rejectedKeys) {
    const res = await postWithCsrf(
      ownerAAgent,
      "/api/turfs",
      validTurfBody({ [key]: value }),
      ownerACsrf,
    );
    assert.equal(res.status, 400, `expected ${key} to be rejected`);
    assert.equal(res.body.success, false);
    assert.equal(res.body.message, "Validation failed");
    assert.ok(Array.isArray(res.body.errors));
  }

  assert.equal(await Turf.countDocuments(), before);
});

test("turf creation validates every field with Zod", async () => {
  const base = validTurfBody();
  const address = base.address as Record<string, unknown>;
  const before = await Turf.countDocuments();

  const invalidCases: Array<{
    label: string;
    overrides: Record<string, unknown>;
    field: string;
  }> = [
    { label: "short name", overrides: { name: "A" }, field: "name" },
    {
      label: "long description",
      overrides: { description: "x".repeat(1001) },
      field: "description",
    },
    {
      label: "missing address line",
      overrides: { address: { ...address, line: "" } },
      field: "address.line",
    },
    {
      label: "missing city",
      overrides: { address: { ...address, city: "" } },
      field: "address.city",
    },
    {
      label: "unknown address key",
      overrides: { address: { ...address, country: "India" } },
      field: "address",
    },
    { label: "no sports", overrides: { sports: [] }, field: "sports" },
    {
      label: "unsupported sport",
      overrides: { sports: ["chess"] },
      field: "sports.0",
    },
    {
      label: "duplicate sports",
      overrides: { sports: ["football", "football"] },
      field: "sports",
    },
    {
      label: "negative price",
      overrides: { pricePerHour: -1 },
      field: "pricePerHour",
    },
    {
      label: "price as text",
      overrides: { pricePerHour: "1200" },
      field: "pricePerHour",
    },
    {
      label: "price too large",
      overrides: { pricePerHour: 1_000_001 },
      field: "pricePerHour",
    },
    {
      label: "bad opening time",
      overrides: { openTime: "6:00" },
      field: "openTime",
    },
    {
      label: "bad closing time",
      overrides: { closeTime: "24:00" },
      field: "closeTime",
    },
    {
      label: "closing before opening",
      overrides: { openTime: "20:00", closeTime: "08:00" },
      field: "closeTime",
    },
    {
      label: "closing equals opening",
      overrides: { openTime: "08:00", closeTime: "08:00" },
      field: "closeTime",
    },
    {
      label: "empty amenity",
      overrides: { amenities: ["Parking", "  "] },
      field: "amenities.1",
    },
    {
      label: "too many amenities",
      overrides: { amenities: Array.from({ length: 31 }, (_, i) => `Amenity ${i}`) },
      field: "amenities",
    },
    {
      label: "non-http image",
      overrides: { images: ["ftp://example.com/turf.jpg"] },
      field: "images.0",
    },
    {
      label: "not a URL image",
      overrides: { images: ["not-a-url"] },
      field: "images.0",
    },
    {
      label: "too many images",
      overrides: {
        images: Array.from({ length: 11 }, (_, i) => `https://example.com/${i}.jpg`),
      },
      field: "images",
    },
    {
      label: "non-boolean active flag",
      overrides: { isActive: "yes" },
      field: "isActive",
    },
  ];

  for (const item of invalidCases) {
    const res = await postWithCsrf(
      ownerAAgent,
      "/api/turfs",
      validTurfBody(item.overrides),
      ownerACsrf,
    );
    assert.equal(res.status, 400, `${item.label}: ${JSON.stringify(res.body)}`);
    assert.equal(res.body.success, false);
    assert.equal(res.body.message, "Validation failed");
    assert.ok(
      res.body.errors.some(
        (issue: { field: string; message: string }) =>
          issue.field === item.field && issue.message.length > 0,
      ),
      `${item.label}: expected field "${item.field}", got ${JSON.stringify(res.body.errors)}`,
    );
  }

  assert.equal(await Turf.countDocuments(), before);
});

// ---------------------------------------------------------------------------
// Read / update / delete for owners
// ---------------------------------------------------------------------------

test("owners can read, update and delete their own turfs, including hidden ones", async () => {
  const created = await createTurfViaApi({ name: "Owner Lifecycle Turf" });
  const id = created.id as string;

  // Owner read (management detail) works for an inactive turf.
  await ownerAAgent
    .patch(`/api/turfs/${id}`)
    .set("x-csrf-token", ownerACsrf)
    .send({ isActive: false })
    .expect(200);

  const publicHidden = await request(app).get(`/api/turfs/${id}`);
  assert.equal(publicHidden.status, 404);

  const managed = await ownerAAgent.get(`/api/turfs/manage/${id}`).expect(200);
  assert.equal(managed.body.data.turf.isActive, false);
  assert.equal(managed.body.data.turf.owner.id, ownerA.id);

  // Partial update of several fields.
  const patch = await ownerAAgent
    .patch(`/api/turfs/${id}`)
    .set("x-csrf-token", ownerACsrf)
    .send({
      name: "Owner Lifecycle Renamed",
      description: "Updated description",
      address: { line: "99 New Road", city: "Mumbai", state: "Maharashtra" },
      sports: ["football"],
      pricePerHour: 1800,
      amenities: ["Floodlights"],
      images: ["https://example.com/new.jpg"],
      isActive: true,
    });

  assert.equal(patch.status, 200, JSON.stringify(patch.body));
  assert.equal(patch.body.message, "Turf updated successfully");
  const updated = patch.body.data.turf;
  assert.equal(updated.name, "Owner Lifecycle Renamed");
  assert.equal(updated.description, "Updated description");
  assert.deepEqual(updated.address, {
    line: "99 New Road",
    city: "Mumbai",
    state: "Maharashtra",
  });
  assert.deepEqual(updated.sports, ["football"]);
  assert.equal(updated.pricePerHour, 1800);
  assert.equal(updated.owner.id, ownerA.id, "owner must never change on update");
  assert.equal(updated.isActive, true);

  // The updated active turf is now public.
  const publicDetail = await request(app).get(`/api/turfs/${id}`).expect(200);
  assert.equal(publicDetail.body.data.turf.name, "Owner Lifecycle Renamed");

  // Delete it (with CSRF), then confirm it is gone.
  const removed = await ownerAAgent
    .delete(`/api/turfs/${id}`)
    .set("x-csrf-token", ownerACsrf);
  assert.equal(removed.status, 200);
  assert.equal(removed.body.success, true);
  assert.equal(removed.body.message, "Turf deleted successfully");
  assert.equal(removed.body.data, null);

  assert.equal(await Turf.findById(id), null);
  await ownerAAgent.get(`/api/turfs/manage/${id}`).expect(404);
  await request(app).get(`/api/turfs/${id}`).expect(404);
  await ownerAAgent
    .delete(`/api/turfs/${id}`)
    .set("x-csrf-token", ownerACsrf)
    .expect(404);
});

test("updates enforce the opening/closing time rule and non-empty bodies", async () => {
  const created = await createTurfViaApi({
    name: "Time Rule Turf",
    openTime: "06:00",
    closeTime: "23:00",
  });
  const id = created.id as string;

  const openingOnly = await ownerAAgent
    .patch(`/api/turfs/${id}`)
    .set("x-csrf-token", ownerACsrf)
    .send({ openTime: "23:30" });
  assert.equal(openingOnly.status, 400);
  assert.equal(openingOnly.body.success, false);
  assert.ok(
    openingOnly.body.errors.some(
      (issue: { field: string }) => issue.field === "closeTime",
    ),
  );

  const closingOnly = await ownerAAgent
    .patch(`/api/turfs/${id}`)
    .set("x-csrf-token", ownerACsrf)
    .send({ closeTime: "05:00" });
  assert.equal(closingOnly.status, 400);
  assert.ok(
    closingOnly.body.errors.some(
      (issue: { field: string }) => issue.field === "closeTime",
    ),
  );

  const empty = await ownerAAgent
    .patch(`/api/turfs/${id}`)
    .set("x-csrf-token", ownerACsrf)
    .send({});
  assert.equal(empty.status, 400);
  assert.match(empty.body.message, /Validation failed/i);

  const unknown = await ownerAAgent
    .patch(`/api/turfs/${id}`)
    .set("x-csrf-token", ownerACsrf)
    .send({ ownerId: ownerB.id });
  assert.equal(unknown.status, 400);

  // Failed updates left the original times untouched.
  const unchanged = await Turf.findById(id);
  assert.equal(unchanged?.openTime, "06:00");
  assert.equal(unchanged?.closeTime, "23:00");
  assert.equal(unchanged?.owner.toString(), ownerA.id);

  const valid = await ownerAAgent
    .patch(`/api/turfs/${id}`)
    .set("x-csrf-token", ownerACsrf)
    .send({ closeTime: "20:00" });
  assert.equal(valid.status, 200);
  assert.equal(valid.body.data.turf.closeTime, "20:00");
  assert.equal(valid.body.data.turf.openTime, "06:00");

  const missing = await ownerAAgent
    .patch("/api/turfs/64b7f1c2a1b2c3d4e5f60718")
    .set("x-csrf-token", ownerACsrf)
    .send({ name: "No Such Turf" });
  assert.equal(missing.status, 404);
  assert.equal(missing.body.message, "Turf not found.");
});

// ---------------------------------------------------------------------------
// Ownership restrictions
// ---------------------------------------------------------------------------

test("owners cannot read, update or delete another owner's turfs", async () => {
  const target = await createTurfViaApi({
    name: "Owner A Private Turf",
    isActive: true,
  });
  const id = target.id as string;

  const otherDetail = await ownerBAgent.get(`/api/turfs/manage/${id}`);
  assert.equal(otherDetail.status, 403);
  assert.equal(otherDetail.body.success, false);
  assert.match(otherDetail.body.message, /do not have permission/i);

  const otherUpdate = await ownerBAgent
    .patch(`/api/turfs/${id}`)
    .set("x-csrf-token", ownerBCsrf)
    .send({ name: "Hijacked Turf", isActive: false });
  assert.equal(otherUpdate.status, 403);
  assert.match(otherUpdate.body.message, /do not have permission/i);

  const otherDelete = await ownerBAgent
    .delete(`/api/turfs/${id}`)
    .set("x-csrf-token", ownerBCsrf);
  assert.equal(otherDelete.status, 403);

  // Nothing changed and the turf still exists for its real owner.
  const saved = await Turf.findById(id);
  assert.equal(saved?.name, "Owner A Private Turf");
  assert.equal(saved?.isActive, true);
  assert.equal(saved?.owner.toString(), ownerA.id);
  await ownerAAgent.get(`/api/turfs/manage/${id}`).expect(200);

  // Management list is scoped to each owner's own turfs.
  const ownList = await ownerBAgent
    .get("/api/turfs/manage")
    .query({ search: "Owner A Private Turf" });
  assert.equal(ownList.status, 200);
  assert.equal(ownList.body.data.turfs.length, 0);

  const adminList = await adminAgent
    .get("/api/turfs/manage")
    .query({ search: "Owner A Private Turf" });
  assert.equal(adminList.status, 200);
  assert.equal(adminList.body.data.turfs.length, 1);
  assert.equal(adminList.body.data.turfs[0].owner.id, ownerA.id);
});

// ---------------------------------------------------------------------------
// Admin management
// ---------------------------------------------------------------------------

test("admins can view and manage every turf regardless of owner", async () => {
  const ownerATurf = await createTurfViaApi({
    name: "Admin Managed A Turf",
    isActive: false,
  });
  const ownerBTurf = await postWithCsrf(
    ownerBAgent,
    "/api/turfs",
    validTurfBody({ name: "Admin Managed B Turf", isActive: true }),
    ownerBCsrf,
  ).then((res) => {
    assert.equal(res.status, 201);
    return res.body.data.turf as Record<string, unknown>;
  });

  // Management list includes both owners' active and hidden turfs.
  const list = await adminAgent
    .get("/api/turfs/manage")
    .query({ search: "Admin Managed" });
  assert.equal(list.status, 200);
  assert.equal(list.body.data.turfs.length, 2);
  const listedIds = list.body.data.turfs.map((turf: { id: string }) => turf.id);
  assert.ok(listedIds.includes(ownerATurf.id as string));
  assert.ok(listedIds.includes(ownerBTurf.id as string));

  // Admin can read an owner's inactive turf.
  const detail = await adminAgent
    .get(`/api/turfs/manage/${ownerATurf.id}`)
    .expect(200);
  assert.equal(detail.body.data.turf.isActive, false);
  assert.equal(detail.body.data.turf.owner.id, ownerA.id);

  // Admin can update it; ownership stays with the original owner.
  const update = await adminAgent
    .patch(`/api/turfs/${ownerATurf.id}`)
    .set("x-csrf-token", adminCsrf)
    .send({ name: "Admin Renamed A Turf", isActive: true, pricePerHour: 1750 });
  assert.equal(update.status, 200, JSON.stringify(update.body));
  assert.equal(update.body.data.turf.name, "Admin Renamed A Turf");
  assert.equal(update.body.data.turf.isActive, true);
  assert.equal(update.body.data.turf.pricePerHour, 1750);
  assert.equal(update.body.data.turf.owner.id, ownerA.id);

  // Admin can delete another owner's turf.
  const remove = await adminAgent
    .delete(`/api/turfs/${ownerATurf.id}`)
    .set("x-csrf-token", adminCsrf);
  assert.equal(remove.status, 200);
  assert.equal(await Turf.findById(ownerATurf.id), null);

  // The other owner's turf is untouched.
  const savedB = await Turf.findById(ownerBTurf.id);
  assert.equal(savedB?.name, "Admin Managed B Turf");
  assert.equal(savedB?.owner.toString(), ownerB.id);
});

test("admins can create a turf and ownership still comes from the session", async () => {
  const res = await postWithCsrf(
    adminAgent,
    "/api/turfs",
    validTurfBody({ name: "Admin Created Turf", ownerId: ownerA.id }),
    adminCsrf,
  );
  // ownerId is rejected even for an admin: ownership is never client-controlled.
  assert.equal(res.status, 400);

  const created = await postWithCsrf(
    adminAgent,
    "/api/turfs",
    validTurfBody({ name: "Admin Created Turf" }),
    adminCsrf,
  );
  assert.equal(created.status, 201, JSON.stringify(created.body));
  assert.equal(created.body.data.turf.owner.id, admin.id);
  assert.equal(created.body.data.turf.isActive, true);
});

test("deleting an owner invalidates their existing management session", async () => {
  const temporaryOwner = await createTestUser(ctx, {
    email: "deleted-owner@turf-crud.test",
    role: "owner",
  });
  const session = await loginAs(app, temporaryOwner.email);

  await session.agent.get("/api/turfs/manage").expect(200);
  await User.deleteOne({ _id: temporaryOwner.id });

  const afterDelete = await session.agent.get("/api/turfs/manage");
  assert.equal(afterDelete.status, 401);
  assert.match(afterDelete.body.message, /no longer exists/i);
});
