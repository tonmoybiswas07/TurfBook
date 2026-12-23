import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import {
  loginAs,
  startTestApp,
  type TestAgent,
} from "./helpers.js";
import {
  createTestUser,
  insertTurf,
  type TestUser,
} from "./turfTestUtils.js";

const ctx = await startTestApp();
after(async () => {
  await ctx.close();
});

const { app } = ctx;

let ownerA: TestUser;
let ownerB: TestUser;
let admin: TestUser;
let ownerAAgent: TestAgent;
let ownerBAgent: TestAgent;
let adminAgent: TestAgent;

// Active fixtures (5): Alpha, Beta, Cafe, Delta, Echo
// Hidden fixtures (2): Gamma (owner A), Foxtrot (owner B)
const FIXTURES = [
  {
    owner: "A",
    name: "Alpha Arena",
    description: "Floodlit football ground",
    address: { line: "1 Alpha Road", city: "Pune", state: "Maharashtra" },
    sports: ["football"],
    pricePerHour: 1000,
    amenities: ["Parking", "Changing rooms"],
    isActive: true,
  },
  {
    owner: "A",
    name: "Beta Sports Hub",
    description: "Cricket practice nets",
    address: { line: "2 Beta Street", city: "Mumbai", state: "Maharashtra" },
    sports: ["cricket"],
    pricePerHour: 2500,
    amenities: ["Floodlights"],
    isActive: true,
  },
  {
    owner: "A",
    name: "Gamma Indoor Court",
    description: "Indoor badminton courts",
    address: { line: "3 Gamma Lane", city: "Pune", state: "Maharashtra" },
    sports: ["badminton"],
    pricePerHour: 800,
    amenities: ["Air conditioned"],
    isActive: false,
  },
  {
    owner: "A",
    name: "Cafe+Park (Pitch)",
    description: "Family cafe and volleyball",
    address: { line: "4 Cafe Avenue", city: "Pune", state: "Maharashtra" },
    sports: ["volleyball"],
    pricePerHour: 500,
    amenities: ["Cafe"],
    isActive: true,
  },
  {
    owner: "B",
    name: "Delta Turf Park",
    description: "Multi-sport turf with a cafe",
    address: { line: "5 Delta Drive", city: "Bengaluru", state: "Karnataka" },
    sports: ["football", "basketball"],
    pricePerHour: 1500,
    amenities: ["Showers"],
    isActive: true,
  },
  {
    owner: "B",
    name: "Echo Field",
    description: "Five-a-side football",
    address: { line: "6 Echo Way", city: "Mumbai", state: "Maharashtra" },
    sports: ["football"],
    pricePerHour: 1000,
    amenities: ["Parking"],
    isActive: true,
  },
  {
    owner: "B",
    name: "Foxtrot Arena",
    description: "Tennis courts",
    address: { line: "7 Foxtrot Marg", city: "Delhi", state: "Delhi" },
    sports: ["tennis"],
    pricePerHour: 3000,
    amenities: ["Coaching"],
    isActive: false,
  },
] as const;

before(async () => {
  ownerA = await createTestUser(ctx, {
    email: "owner-a@turf-query.test",
    role: "owner",
    name: "Query Owner A",
  });
  ownerB = await createTestUser(ctx, {
    email: "owner-b@turf-query.test",
    role: "owner",
    name: "Query Owner B",
  });
  admin = await createTestUser(ctx, {
    email: "admin@turf-query.test",
    role: "admin",
    name: "Query Admin",
  });

  // Sequential inserts keep newest-first order deterministic even when two
  // documents share the same millisecond (the sort falls back to _id).
  for (const { owner, ...fixture } of FIXTURES) {
    await insertTurf(ctx, owner === "A" ? ownerA.id : ownerB.id, fixture);
  }

  ownerAAgent = (await loginAs(app, ownerA.email)).agent;
  ownerBAgent = (await loginAs(app, ownerB.email)).agent;
  adminAgent = (await loginAs(app, admin.email)).agent;
});

/** Calls the public list endpoint and returns the response body data. */
async function publicList(query: Record<string, string | number> = {}) {
  const res = await request(app).get("/api/turfs").query(query).expect(200);
  return res.body.data as {
    turfs: Array<{ id: string; name: string; pricePerHour: number }>;
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
      hasNextPage: boolean;
      hasPrevPage: boolean;
    };
  };
}

/** Calls the management list endpoint and returns the response body data. */
async function manageList(
  agent: TestAgent,
  query: Record<string, string | number> = {},
) {
  const res = await agent.get("/api/turfs/manage").query(query).expect(200);
  return res.body.data as {
    turfs: Array<{
      id: string;
      name: string;
      isActive: boolean;
      owner: { id: string; name: string };
    }>;
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
      hasNextPage: boolean;
      hasPrevPage: boolean;
    };
  };
}

function names(data: { turfs: Array<{ name: string }> }): string[] {
  return data.turfs.map((turf) => turf.name);
}

async function expectPublicError(
  query: Record<string, string | number>,
  expectedField: string,
): Promise<void> {
  const res = await request(app).get("/api/turfs").query(query);
  assert.equal(res.status, 400, JSON.stringify(res.body));
  assert.equal(res.body.success, false);
  assert.equal(res.body.message, "Validation failed");
  assert.ok(
    res.body.errors.some(
      (issue: { field: string }) =>
        issue.field === expectedField ||
        issue.field === `query.${expectedField}`,
    ),
    `expected field "${expectedField}", got ${JSON.stringify(res.body.errors)}`,
  );
}

// ---------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------

test("search matches name, description, city and amenities case-insensitively", async () => {
  assert.deepEqual(names(await publicList({ search: "alpha" })), ["Alpha Arena"]);
  assert.deepEqual(names(await publicList({ search: "PRACTICE" })), [
    "Beta Sports Hub",
  ]);
  assert.deepEqual(names(await publicList({ search: "bengaluru" })), [
    "Delta Turf Park",
  ]);
  assert.deepEqual(names(await publicList({ search: "floodlit" })), [
    "Alpha Arena",
  ]);
  // Default order is newest first, so the newer Echo Field comes first.
  assert.deepEqual(names(await publicList({ search: "parking" })), [
    "Echo Field",
    "Alpha Arena",
  ]);
  assert.deepEqual(
    new Set(names(await publicList({ search: "cafe" }))),
    new Set(["Cafe+Park (Pitch)", "Delta Turf Park"]),
  );

  // Hidden turfs never appear in public search results.
  const hidden = await publicList({ search: "gamma" });
  assert.deepEqual(names(hidden), []);
  assert.equal(hidden.pagination.total, 0);
  assert.equal(hidden.pagination.totalPages, 0);
});

test("search text is escaped and never treated as a regular expression", async () => {
  // "+", "(" and ")" must match literally, not as regex operators.
  assert.deepEqual(names(await publicList({ search: "Cafe+Park (Pitch)" })), [
    "Cafe+Park (Pitch)",
  ]);
  assert.deepEqual(names(await publicList({ search: "(Pitch)" })), [
    "Cafe+Park (Pitch)",
  ]);

  // A regex wildcard must be treated as literal text, so nothing matches.
  assert.deepEqual(names(await publicList({ search: ".*" })), []);

  // An invalid regex fragment returns an empty list rather than a 500.
  const res = await request(app)
    .get("/api/turfs")
    .query({ search: "[" })
    .expect(200);
  assert.deepEqual(names(res.body.data), []);
});

// ---------------------------------------------------------------------------
// Location, sport and price filters
// ---------------------------------------------------------------------------

test("location filter matches a city case-insensitively and exactly", async () => {
  assert.deepEqual(
    new Set(names(await publicList({ location: "pune" }))),
    new Set(["Alpha Arena", "Cafe+Park (Pitch)"]),
  );
  assert.deepEqual(
    new Set(names(await publicList({ location: "MUMBAI" }))),
    new Set(["Beta Sports Hub", "Echo Field"]),
  );
  // Partial city names do not match.
  assert.deepEqual(names(await publicList({ location: "pun" })), []);
  // Delhi only has a hidden turf, so public results are empty.
  assert.deepEqual(names(await publicList({ location: "delhi" })), []);
});

test("sport filter works alone and together with other filters", async () => {
  assert.deepEqual(
    new Set(names(await publicList({ sport: "football" }))),
    new Set(["Alpha Arena", "Delta Turf Park", "Echo Field"]),
  );
  assert.deepEqual(names(await publicList({ sport: "cricket" })), [
    "Beta Sports Hub",
  ]);
  assert.deepEqual(names(await publicList({ sport: "volleyball" })), [
    "Cafe+Park (Pitch)",
  ]);
  // Badminton exists only as a hidden turf.
  assert.deepEqual(names(await publicList({ sport: "badminton" })), []);

  // Multiple sports on one turf: the array contains basketball.
  assert.deepEqual(names(await publicList({ sport: "basketball" })), [
    "Delta Turf Park",
  ]);

  assert.deepEqual(
    names(await publicList({ location: "pune", sport: "volleyball" })),
    ["Cafe+Park (Pitch)"],
  );
});

test("price filters are inclusive and can be combined", async () => {
  assert.deepEqual(
    new Set(names(await publicList({ minPrice: 1000, maxPrice: 1500 }))),
    new Set(["Alpha Arena", "Delta Turf Park", "Echo Field"]),
  );
  // 800 belongs to a hidden turf, so only the 500 turf is returned.
  assert.deepEqual(names(await publicList({ maxPrice: 800 })), [
    "Cafe+Park (Pitch)",
  ]);
  assert.deepEqual(names(await publicList({ minPrice: 2500 })), [
    "Beta Sports Hub",
  ]);
  assert.deepEqual(
    new Set(names(await publicList({ maxPrice: 1000 }))),
    new Set(["Alpha Arena", "Cafe+Park (Pitch)", "Echo Field"]),
  );
  assert.equal((await publicList({ minPrice: 1000, maxPrice: 1000 })).pagination.total, 2);
  assert.equal((await publicList({ minPrice: 0, maxPrice: 0 })).pagination.total, 0);
});

test("combined search, location, sport and price filters apply together", async () => {
  const data = await publicList({
    search: "football",
    location: "mumbai",
    sport: "football",
    minPrice: 1000,
    maxPrice: 1000,
    sort: "name_asc",
  });
  assert.deepEqual(names(data), ["Echo Field"]);
  assert.equal(data.pagination.total, 1);
});

test("invalid list query parameters return 400 validation errors", async () => {
  await expectPublicError({ minPrice: -1 }, "minPrice");
  await expectPublicError({ maxPrice: "abc" }, "maxPrice");
  await expectPublicError({ minPrice: 1000001 }, "minPrice");
  await expectPublicError({ minPrice: 1500, maxPrice: 1000 }, "maxPrice");
  await expectPublicError({ sport: "chess" }, "sport");
  await expectPublicError({ sort: "random" }, "sort");
  await expectPublicError({ page: 0 }, "page");
  await expectPublicError({ page: 1.5 }, "page");
  await expectPublicError({ page: "abc" }, "page");
  await expectPublicError({ limit: 0 }, "limit");
  await expectPublicError({ limit: 51 }, "limit");
  await expectPublicError({ limit: "many" }, "limit");
  // Public browsing does not accept management-only or unknown parameters.
  await expectPublicError({ status: "active" }, "query");
  await expectPublicError({ owner: ownerA.id }, "query");
  await expectPublicError({ search: "a".repeat(101) }, "search");
  await expectPublicError({ location: "a".repeat(81) }, "location");
});

test("duplicate scalar query parameters are rejected", async () => {
  const res = await request(app).get("/api/turfs?page=1&page=2");
  assert.equal(res.status, 400);
  assert.equal(res.body.success, false);
});

test("empty query values fall back to defaults", async () => {
  const res = await request(app)
    .get("/api/turfs?search=&location=&sport=&minPrice=&maxPrice=&sort=&page=&limit=")
    .expect(200);
  assert.equal(res.body.data.pagination.page, 1);
  assert.equal(res.body.data.pagination.limit, 12);
  assert.equal(res.body.data.pagination.total, 5);
  assert.deepEqual(
    res.body.data.turfs.map((turf: { name: string }) => turf.name),
    ["Echo Field", "Delta Turf Park", "Cafe+Park (Pitch)", "Beta Sports Hub", "Alpha Arena"],
  );
});

// ---------------------------------------------------------------------------
// Sorting
// ---------------------------------------------------------------------------

test("sorting supports newest, oldest, price and name in both directions", async () => {
  const byNameAsc = names(await publicList({ sort: "name_asc" }));
  assert.deepEqual(byNameAsc, [
    "Alpha Arena",
    "Beta Sports Hub",
    "Cafe+Park (Pitch)",
    "Delta Turf Park",
    "Echo Field",
  ]);

  const byNameDesc = names(await publicList({ sort: "name_desc" }));
  assert.deepEqual(byNameDesc, [...byNameAsc].reverse());

  // Equal prices (1000) are ordered newest-first as a stable tie-breaker.
  const byPriceAsc = await publicList({ sort: "price_asc" });
  assert.deepEqual(names(byPriceAsc), [
    "Cafe+Park (Pitch)",
    "Echo Field",
    "Alpha Arena",
    "Delta Turf Park",
    "Beta Sports Hub",
  ]);
  assert.deepEqual(
    byPriceAsc.turfs.map((turf) => turf.pricePerHour),
    [500, 1000, 1000, 1500, 2500],
  );

  const byPriceDesc = await publicList({ sort: "price_desc" });
  assert.deepEqual(names(byPriceDesc), [
    "Beta Sports Hub",
    "Delta Turf Park",
    "Echo Field",
    "Alpha Arena",
    "Cafe+Park (Pitch)",
  ]);
  assert.deepEqual(
    byPriceDesc.turfs.map((turf) => turf.pricePerHour),
    [2500, 1500, 1000, 1000, 500],
  );

  const newestIds = (await publicList({ sort: "newest" })).turfs.map((t) => t.id);
  assert.deepEqual(names(await publicList({ sort: "newest" })), [
    "Echo Field",
    "Delta Turf Park",
    "Cafe+Park (Pitch)",
    "Beta Sports Hub",
    "Alpha Arena",
  ]);

  // Default order is newest first.
  assert.deepEqual(
    (await publicList()).turfs.map((turf) => turf.id),
    newestIds,
  );

  assert.deepEqual(names(await publicList({ sort: "oldest" })), [
    "Alpha Arena",
    "Beta Sports Hub",
    "Cafe+Park (Pitch)",
    "Delta Turf Park",
    "Echo Field",
  ]);
});

// ---------------------------------------------------------------------------
// Pagination
// ---------------------------------------------------------------------------

test("pagination returns stable slices and accurate metadata", async () => {
  const page1 = await publicList({ sort: "name_asc", limit: 2, page: 1 });
  assert.deepEqual(names(page1), ["Alpha Arena", "Beta Sports Hub"]);
  assert.deepEqual(page1.pagination, {
    page: 1,
    limit: 2,
    total: 5,
    totalPages: 3,
    hasNextPage: true,
    hasPrevPage: false,
  });

  const page2 = await publicList({ sort: "name_asc", limit: 2, page: 2 });
  assert.deepEqual(names(page2), ["Cafe+Park (Pitch)", "Delta Turf Park"]);
  assert.deepEqual(page2.pagination, {
    page: 2,
    limit: 2,
    total: 5,
    totalPages: 3,
    hasNextPage: true,
    hasPrevPage: true,
  });

  const page3 = await publicList({ sort: "name_asc", limit: 2, page: 3 });
  assert.deepEqual(names(page3), ["Echo Field"]);
  assert.deepEqual(page3.pagination, {
    page: 3,
    limit: 2,
    total: 5,
    totalPages: 3,
    hasNextPage: false,
    hasPrevPage: true,
  });

  const beyond = await publicList({ sort: "name_asc", limit: 2, page: 4 });
  assert.deepEqual(names(beyond), []);
  assert.deepEqual(beyond.pagination, {
    page: 4,
    limit: 2,
    total: 5,
    totalPages: 3,
    hasNextPage: false,
    hasPrevPage: true,
  });

  // Maximum page size is 50.
  const maxPage = await publicList({ limit: 50 });
  assert.equal(maxPage.turfs.length, 5);
  assert.equal(maxPage.pagination.limit, 50);
  assert.equal(maxPage.pagination.totalPages, 1);
  assert.equal(maxPage.pagination.hasNextPage, false);
});

// ---------------------------------------------------------------------------
// Management list scopes and status filter
// ---------------------------------------------------------------------------

test("management list scopes owners to their own turfs and shows all turfs to admins", async () => {
  const ownerAList = await manageList(ownerAAgent, { limit: 50 });
  assert.deepEqual(
    new Set(names(ownerAList)),
    new Set([
      "Alpha Arena",
      "Beta Sports Hub",
      "Gamma Indoor Court",
      "Cafe+Park (Pitch)",
    ]),
  );
  assert.equal(ownerAList.pagination.total, 4);
  for (const turf of ownerAList.turfs) {
    assert.equal(turf.owner.id, ownerA.id);
    assert.equal(turf.owner.name, "Query Owner A");
  }

  const ownerBList = await manageList(ownerBAgent, { limit: 50 });
  assert.deepEqual(
    new Set(names(ownerBList)),
    new Set(["Delta Turf Park", "Echo Field", "Foxtrot Arena"]),
  );
  assert.equal(ownerBList.pagination.total, 3);
  for (const turf of ownerBList.turfs) {
    assert.equal(turf.owner.id, ownerB.id);
  }

  const adminList = await manageList(adminAgent, { limit: 50 });
  assert.equal(adminList.pagination.total, 7);
  assert.equal(adminList.turfs.length, 7);

  // Filters can never widen an owner's scope to another owner's turfs.
  assert.deepEqual(names(await manageList(ownerAAgent, { search: "delta" })), []);
  assert.deepEqual(names(await manageList(ownerBAgent, { location: "pune" })), []);

  // There is no owner filter: unknown query keys are rejected.
  const ownerParam = await ownerAAgent
    .get("/api/turfs/manage")
    .query({ owner: ownerB.id });
  assert.equal(ownerParam.status, 400);

  // Admin search can find hidden turfs and filter by owner-agnostic fields.
  assert.deepEqual(names(await manageList(adminAgent, { search: "delta" })), [
    "Delta Turf Park",
  ]);
  assert.deepEqual(
    names(await manageList(adminAgent, { location: "delhi" })),
    ["Foxtrot Arena"],
  );
  assert.deepEqual(
    names(await manageList(adminAgent, { sport: "badminton" })),
    ["Gamma Indoor Court"],
  );
});

test("management list supports the status filter for owners and admins", async () => {
  // Owner A: 3 active + 1 inactive.
  const ownerActive = await manageList(ownerAAgent, { status: "active", limit: 50 });
  assert.equal(ownerActive.pagination.total, 3);
  assert.ok(ownerActive.turfs.every((turf) => turf.isActive));

  const ownerInactive = await manageList(ownerAAgent, {
    status: "inactive",
    limit: 50,
  });
  assert.deepEqual(names(ownerInactive), ["Gamma Indoor Court"]);
  assert.ok(ownerInactive.turfs.every((turf) => !turf.isActive));

  // Admin: 5 active + 2 inactive = 7 total.
  assert.equal(
    (await manageList(adminAgent, { status: "all", limit: 50 })).pagination.total,
    7,
  );
  assert.equal(
    (await manageList(adminAgent, { status: "active", limit: 50 })).pagination.total,
    5,
  );
  const adminInactive = await manageList(adminAgent, {
    status: "inactive",
    limit: 50,
  });
  assert.deepEqual(
    new Set(names(adminInactive)),
    new Set(["Gamma Indoor Court", "Foxtrot Arena"]),
  );
});

test("management list supports search, filters, sorting and pagination together", async () => {
  const page1 = await manageList(adminAgent, {
    location: "pune",
    sort: "price_asc",
    limit: 1,
    page: 1,
  });
  assert.deepEqual(names(page1), ["Cafe+Park (Pitch)"]);
  assert.deepEqual(page1.pagination, {
    page: 1,
    limit: 1,
    total: 3,
    totalPages: 3,
    hasNextPage: true,
    hasPrevPage: false,
  });

  const page2 = await manageList(adminAgent, {
    location: "pune",
    sort: "price_asc",
    limit: 1,
    page: 2,
  });
  assert.deepEqual(names(page2), ["Gamma Indoor Court"]);

  const page3 = await manageList(adminAgent, {
    location: "pune",
    sort: "price_asc",
    limit: 1,
    page: 3,
  });
  assert.deepEqual(names(page3), ["Alpha Arena"]);
  assert.equal(page3.pagination.hasNextPage, false);
  assert.equal(page3.pagination.hasPrevPage, true);
});

test("management list rejects invalid query values and unknown params", async () => {
  const res = await adminAgent.get("/api/turfs/manage").query({ status: "deleted" });
  assert.equal(res.status, 400);
  assert.equal(res.body.success, false);
  assert.ok(
    res.body.errors.some(
      (issue: { field: string }) =>
        issue.field === "status" || issue.field === "query.status",
    ),
  );

  const unknown = await adminAgent
    .get("/api/turfs/manage")
    .query({ isFeatured: "true" });
  assert.equal(unknown.status, 400);
  assert.equal(unknown.body.success, false);

  const badPage = await ownerAAgent
    .get("/api/turfs/manage")
    .query({ page: 0 });
  assert.equal(badPage.status, 400);
});
