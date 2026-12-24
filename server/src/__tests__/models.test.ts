import test, { after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import type { Sport } from "../constants/turf.js";
import { hashTestPassword, startTestApp } from "./helpers.js";

const ctx = await startTestApp();
after(async () => {
  await ctx.close();
});

const { models } = ctx;
const { User, Turf, Slot, Booking, Payment } = models;

async function expectValidationError(
  promise: Promise<unknown>,
  field?: string,
): Promise<void> {
  try {
    await promise;
  } catch (error) {
    assert.ok(
      error instanceof mongoose.Error.ValidationError,
      `expected a ValidationError, got: ${String(error)}`,
    );
    if (field) {
      assert.ok(
        error.errors[field],
        `expected a validation error on "${field}", got: ${Object.keys(error.errors).join(", ")}`,
      );
    }
    return;
  }
  assert.fail("expected a ValidationError but the operation succeeded");
}

async function expectDuplicateKeyError(promise: Promise<unknown>): Promise<void> {
  try {
    await promise;
  } catch (error) {
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? (error as { code?: number }).code
        : undefined;
    assert.equal(code, 11000, `expected duplicate key error 11000, got: ${String(error)}`);
    return;
  }
  assert.fail("expected a duplicate key error but the operation succeeded");
}

function hasIndex(
  model: { schema: { indexes(): unknown[] } },
  expectedFields: Record<string, number>,
  expectedOptions: Record<string, unknown> = {},
): boolean {
  const indexes = model.schema.indexes() as Array<
    [Record<string, unknown>, Record<string, unknown>]
  >;
  const fieldKeys = Object.keys(expectedFields);
  const optionKeys = Object.keys(expectedOptions);

  return indexes.some(([fields, options]) => {
    const sameFields =
      fieldKeys.length === Object.keys(fields).length &&
      fieldKeys.every((key) => fields[key] === expectedFields[key]);
    // Options may contain objects (e.g. partialFilterExpression), so compare
    // them by value rather than by reference.
    const sameOptions = optionKeys.every(
      (key) =>
        JSON.stringify(options[key]) === JSON.stringify(expectedOptions[key]),
    );
    return sameFields && sameOptions;
  });
}

// ---------------------------------------------------------------------------
// User
// ---------------------------------------------------------------------------

test("User model: defaults, normalisation, timestamps and validation", async () => {
  const user = await User.create({
    name: "  Model User  ",
    email: "  Model.User@Example.COM ",
    passwordHash: await hashTestPassword(),
  });

  assert.equal(user.name, "Model User");
  assert.equal(user.email, "model.user@example.com");
  assert.equal(user.role, "player");
  assert.equal(user.status, "active");
  assert.equal(user.avatarUrl, null);
  assert.ok(user.createdAt instanceof Date);
  assert.ok(user.updatedAt instanceof Date);

  // All three roles and both statuses are accepted.
  for (const role of ["player", "owner", "admin"] as const) {
    const created = await User.create({
      name: `Role ${role}`,
      email: `${role}-role@example.com`,
      role,
      status: role === "admin" ? "blocked" : "active",
    });
    assert.equal(created.role, role);
    assert.equal(created.status, role === "admin" ? "blocked" : "active");
  }

  await expectValidationError(
    User.create({ email: "noname@example.com", passwordHash: "x" }),
    "name",
  );
  await expectValidationError(User.create({ name: "No Email" }), "email");
  await expectValidationError(
    User.create({ name: "Bad Email", email: "not-an-email" }),
    "email",
  );
  await expectValidationError(
    User.create({ name: "A", email: "short-name@example.com" }),
    "name",
  );
  await expectValidationError(
    User.create({ name: "x".repeat(81), email: "long-name@example.com" }),
    "name",
  );
  await expectValidationError(
    User.create({ name: "Bad Role", email: "bad-role@example.com", role: "superadmin" as never }),
    "role",
  );
  await expectValidationError(
    User.create({ name: "Bad Status", email: "bad-status@example.com", status: "pending" as never }),
    "status",
  );

  // Emails are unique, case-insensitively (they are lowercased first).
  await expectDuplicateKeyError(
    User.create({ name: "Duplicate User", email: "MODEL.USER@example.com" }),
  );
});

test("User model: passwordHash and googleId are hidden by default", async () => {
  const user = await User.create({
    name: "Secret Keeper",
    email: "secret@example.com",
    passwordHash: await hashTestPassword(),
    googleId: "google-secret-id",
  });

  // 1. Normal queries do not even fetch the sensitive fields.
  const loaded = await User.findById(user._id);
  assert.ok(loaded);
  assert.equal(loaded.passwordHash, undefined);
  assert.equal(loaded.googleId, undefined);

  // 2. Explicit select fetches them for server-side checks only...
  const withSecrets = await User.findById(user._id).select("+passwordHash +googleId");
  assert.ok(withSecrets?.passwordHash?.startsWith("$2"));
  assert.equal(withSecrets?.googleId, "google-secret-id");

  // 3. ...but serialisation still strips them (defence in depth).
  const json = withSecrets.toJSON() as unknown as Record<string, unknown>;
  assert.equal(json.passwordHash, undefined);
  assert.equal(json.googleId, undefined);
  assert.equal(json.email, "secret@example.com");

  const parsed = JSON.parse(JSON.stringify(withSecrets)) as Record<string, unknown>;
  assert.equal(parsed.passwordHash, undefined);
  assert.equal(parsed.googleId, undefined);

  const object = withSecrets.toObject() as unknown as Record<string, unknown>;
  assert.equal(object.passwordHash, undefined);
  assert.equal(object.googleId, undefined);
});

test("User model: googleId is unique only when present (sparse index)", async () => {
  // Multiple password-only users have no googleId and must not collide.
  await User.create({ name: "No Google One", email: "nogoogle1@example.com" });
  await User.create({ name: "No Google Two", email: "nogoogle2@example.com" });

  await User.create({
    name: "Google One",
    email: "google1@example.com",
    googleId: "google-unique-1",
  });
  await User.create({
    name: "Google Two",
    email: "google2@example.com",
    googleId: "google-unique-2",
  });

  await expectDuplicateKeyError(
    User.create({
      name: "Google Duplicate",
      email: "google3@example.com",
      googleId: "google-unique-1",
    }),
  );
});

test("User model: has unique email index and role/status schema enums", () => {
  assert.ok(hasIndex(User, { email: 1 }, { unique: true }));
  assert.ok(
    hasIndex(User, { googleId: 1 }, { unique: true, sparse: true }),
  );
  const rolePath = User.schema.path("role");
  const statusPath = User.schema.path("status");
  assert.deepEqual((rolePath as unknown as { enumValues: string[] }).enumValues, [
    "player",
    "owner",
    "admin",
  ]);
  assert.deepEqual(
    (statusPath as unknown as { enumValues: string[] }).enumValues,
    ["active", "blocked"],
  );
});

// ---------------------------------------------------------------------------
// Turf
// ---------------------------------------------------------------------------

async function createOwner(email: string): Promise<{ id: string }> {
  const owner = await User.create({
    name: "Turf Owner",
    email,
    passwordHash: await hashTestPassword(),
    role: "owner",
  });
  return { id: owner._id.toString() };
}

function validTurfInput(ownerId: string | mongoose.Types.ObjectId) {
  return {
    owner: ownerId,
    name: "Green Field Arena",
    description: "A floodlit 5-a-side pitch",
    address: {
      line: "12 Stadium Road",
      city: "Pune",
      state: "Maharashtra",
      pincode: "411001",
    },
    sports: ["football", "cricket"] as Sport[],
    pricePerHour: 1200,
  };
}

test("Turf model: valid turf, defaults, timestamps and owner reference", async () => {
  const owner = await createOwner("turf-owner@models.test");
  const turf = await Turf.create(validTurfInput(owner.id));

  assert.equal(turf.name, "Green Field Arena");
  assert.equal(turf.owner.toString(), owner.id);
  assert.deepEqual(turf.sports, ["football", "cricket"]);
  assert.equal(turf.address.city, "Pune");
  assert.equal((turf.address as unknown as Record<string, unknown>)._id, undefined);
  assert.equal(turf.pricePerHour, 1200);
  assert.equal(turf.openTime, "06:00");
  assert.equal(turf.closeTime, "23:00");
  assert.deepEqual(turf.amenities, []);
  assert.deepEqual(turf.images, []);
  assert.equal(turf.isActive, true);
  assert.ok(turf.createdAt instanceof Date);
  assert.ok(turf.updatedAt instanceof Date);

  // The owner reference resolves through populate and stays secret-free.
  const populated = await Turf.findById(turf._id).populate<{
    owner: { name: string; email: string; passwordHash?: string };
  }>("owner");
  assert.equal(populated?.owner.name, "Turf Owner");
  assert.equal(populated?.owner.email, "turf-owner@models.test");
  assert.equal(populated?.owner.passwordHash, undefined);
});

test("Turf model: validates owner, sports, price, times and address", async () => {
  const owner = await createOwner("turf-validation-owner@models.test");
  const base = validTurfInput(owner.id);

  await expectValidationError(
    Turf.create({ ...base, owner: undefined }),
    "owner",
  );
  await expectValidationError(
    Turf.create({ ...base, name: "A" }),
    "name",
  );
  await expectValidationError(
    Turf.create({ ...base, pricePerHour: -1 }),
    "pricePerHour",
  );
  await expectValidationError(
    Turf.create({ ...base, sports: ["chess"] as never }),
    "sports.0",
  );
  await expectValidationError(
    Turf.create({ ...base, sports: [] }),
    "sports",
  );
  await expectValidationError(
    Turf.create({ ...base, openTime: "6:00" }),
    "openTime",
  );
  await expectValidationError(
    Turf.create({ ...base, closeTime: "24:00" }),
    "closeTime",
  );
  await expectValidationError(
    Turf.create({ ...base, openTime: "06:00", closeTime: "05:00" }),
    "closeTime",
  );
  await expectValidationError(
    Turf.create({ ...base, openTime: "06:00", closeTime: "06:00" }),
    "closeTime",
  );
  await expectValidationError(
    Turf.create({ ...base, address: { line: "Only a line" } as never }),
    "address.city",
  );
  await expectValidationError(Turf.create({ ...base, name: "x".repeat(121) }), "name");
});

test("Turf model: declares lookup indexes", () => {
  assert.ok(hasIndex(Turf, { "address.city": 1, sports: 1 }));
  assert.ok(hasIndex(Turf, { owner: 1, isActive: 1 }));
});

// ---------------------------------------------------------------------------
// Slot
// ---------------------------------------------------------------------------

async function createTurf(suffix: string) {
  const owner = await createOwner(`owner-${suffix}@models.test`);
  const turf = await Turf.create({
    ...validTurfInput(owner.id),
    name: `Turf ${suffix}`,
  });
  return { turf, owner };
}

test("Slot model: valid slot, defaults, timestamps and validation", async () => {
  const { turf } = await createTurf("slot");
  const date = new Date("2026-01-15T00:00:00.000Z");

  const slot = await Slot.create({
    turf: turf._id,
    date,
    startTime: "07:00",
    endTime: "08:00",
    price: 500,
  });

  assert.equal(slot.turf.toString(), turf._id.toString());
  assert.equal(slot.date.toISOString(), date.toISOString());
  assert.equal(slot.startTime, "07:00");
  assert.equal(slot.endTime, "08:00");
  assert.equal(slot.price, 500);
  assert.equal(slot.status, "available");
  assert.ok(slot.createdAt instanceof Date);
  assert.ok(slot.updatedAt instanceof Date);

  const base = {
    turf: turf._id,
    date,
    startTime: "09:00",
    endTime: "10:00",
    price: 500,
  };

  await expectValidationError(Slot.create({ ...base, turf: undefined }), "turf");
  await expectValidationError(Slot.create({ ...base, date: undefined }), "date");
  await expectValidationError(Slot.create({ ...base, startTime: "9:00" }), "startTime");
  await expectValidationError(Slot.create({ ...base, startTime: "24:00" }), "startTime");
  await expectValidationError(Slot.create({ ...base, endTime: "09:60" }), "endTime");
  await expectValidationError(
    Slot.create({ ...base, startTime: "10:00", endTime: "09:00" }),
    "endTime",
  );
  await expectValidationError(
    Slot.create({ ...base, startTime: "10:00", endTime: "10:00" }),
    "endTime",
  );
  await expectValidationError(Slot.create({ ...base, price: -10 }), "price");
  await expectValidationError(
    Slot.create({ ...base, status: "open" as never }),
    "status",
  );

  const statuses = ["available", "booked", "blocked"] as const;
  for (const [index, status] of statuses.entries()) {
    const hour = 11 + index;
    const created = await Slot.create({
      ...base,
      startTime: `${hour}:00`,
      endTime: `${hour + 1}:00`,
      status,
    });
    assert.equal(created.status, status);
  }
});

test("Slot model: a turf cannot have two slots at the same date and start time", async () => {
  const { turf } = await createTurf("slot-unique");
  const { turf: otherTurf } = await createTurf("slot-unique-other");
  const date = new Date("2026-02-01T00:00:00.000Z");
  const nextDay = new Date("2026-02-02T00:00:00.000Z");

  await Slot.create({
    turf: turf._id,
    date,
    startTime: "07:00",
    endTime: "08:00",
    price: 500,
  });

  // Exact duplicate -> rejected by the unique compound index.
  await expectDuplicateKeyError(
    Slot.create({
      turf: turf._id,
      date,
      startTime: "07:00",
      endTime: "08:30",
      price: 600,
    }),
  );

  // Same turf, different start time -> allowed.
  await Slot.create({
    turf: turf._id,
    date,
    startTime: "08:00",
    endTime: "09:00",
    price: 500,
  });

  // Same turf, same start time, different day -> allowed.
  await Slot.create({
    turf: turf._id,
    date: nextDay,
    startTime: "07:00",
    endTime: "08:00",
    price: 500,
  });

  // Different turf, same day and start time -> allowed.
  await Slot.create({
    turf: otherTurf._id,
    date,
    startTime: "07:00",
    endTime: "08:00",
    price: 800,
  });

  assert.ok(
    hasIndex(Slot, { turf: 1, date: 1, startTime: 1 }, { unique: true }),
  );
  assert.ok(hasIndex(Slot, { turf: 1, date: 1, status: 1 }));
});

// ---------------------------------------------------------------------------
// Booking
// ---------------------------------------------------------------------------

async function createBookingFixtures(suffix: string) {
  const player = await User.create({
    name: "Booking Player",
    email: `player-${suffix}@models.test`,
    passwordHash: await hashTestPassword(),
    role: "player",
  });
  const { turf } = await createTurf(`booking-${suffix}`);
  const slot = await Slot.create({
    turf: turf._id,
    date: new Date("2026-03-10T00:00:00.000Z"),
    startTime: "18:00",
    endTime: "19:00",
    price: 900,
  });
  return { player, turf, slot };
}

test("Booking model: valid booking, defaults, references and validation", async () => {
  const { player, turf, slot } = await createBookingFixtures("valid");

  const booking = await Booking.create({
    user: player._id,
    turf: turf._id,
    slot: slot._id,
    totalAmount: 900,
  });

  assert.equal(booking.user.toString(), player._id.toString());
  assert.equal(booking.turf.toString(), turf._id.toString());
  assert.equal(booking.slot.toString(), slot._id.toString());
  assert.equal(booking.status, "pending");
  assert.equal(booking.totalAmount, 900);
  assert.equal(booking.currency, "INR");
  assert.equal(booking.cancelledAt, null);
  assert.ok(booking.createdAt instanceof Date);
  assert.ok(booking.updatedAt instanceof Date);

  // Lowercase currency input is stored uppercase.
  const inrBooking = await Booking.create({
    user: player._id,
    turf: turf._id,
    slot: slot._id,
    totalAmount: 750,
    currency: "inr",
    status: "approved",
  });
  assert.equal(inrBooking.currency, "INR");
  assert.equal(inrBooking.status, "approved");

  // References populate across collections; the user stays safe.
  const populated = await Booking.findById(booking._id)
    .populate<{ user: { email: string; passwordHash?: string } }>("user")
    .populate<{ turf: { name: string } }>("turf")
    .populate<{ slot: { startTime: string; endTime: string } }>("slot");
  assert.equal(populated?.user.email, "player-valid@models.test");
  assert.equal(populated?.user.passwordHash, undefined);
  assert.equal(populated?.turf.name, "Turf booking-valid");
  assert.equal(populated?.slot.startTime, "18:00");
  assert.equal(populated?.slot.endTime, "19:00");

  const base = {
    user: player._id,
    turf: turf._id,
    slot: slot._id,
    totalAmount: 900,
  };

  await expectValidationError(Booking.create({ ...base, user: undefined }), "user");
  await expectValidationError(Booking.create({ ...base, turf: undefined }), "turf");
  await expectValidationError(Booking.create({ ...base, slot: undefined }), "slot");
  await expectValidationError(
    Booking.create({ ...base, totalAmount: undefined }),
    "totalAmount",
  );
  await expectValidationError(
    Booking.create({ ...base, totalAmount: -1 }),
    "totalAmount",
  );
  await expectValidationError(
    Booking.create({ ...base, status: "paid" as never }),
    "status",
  );
  await expectValidationError(
    Booking.create({ ...base, currency: "US" }),
    "currency",
  );

  for (const status of [
    "pending",
    "approved",
    "rejected",
    "cancelled",
    "completed",
  ] as const) {
    const created = await Booking.create({ ...base, status });
    assert.equal(created.status, status);
  }
});

test("Booking model: declares booking lookup indexes", () => {
  assert.ok(hasIndex(Booking, { user: 1, createdAt: -1 }));
  assert.ok(hasIndex(Booking, { turf: 1, createdAt: -1 }));
  assert.ok(hasIndex(Booking, { slot: 1, status: 1 }));
});

// ---------------------------------------------------------------------------
// Payment
// ---------------------------------------------------------------------------

async function createPaymentFixtures(suffix: string) {
  const { player, turf, slot } = await createBookingFixtures(`payment-${suffix}`);
  const booking = await Booking.create({
    user: player._id,
    turf: turf._id,
    slot: slot._id,
    totalAmount: 900,
  });
  return { player, booking };
}

test("Payment model: valid payment, defaults, references and validation", async () => {
  const { player, booking } = await createPaymentFixtures("valid");

  const payment = await Payment.create({
    booking: booking._id,
    user: player._id,
    amount: 900,
  });

  assert.equal(payment.booking.toString(), booking._id.toString());
  assert.equal(payment.user.toString(), player._id.toString());
  assert.equal(payment.amount, 900);
  assert.equal(payment.currency, "USD");
  assert.equal(payment.provider, "stripe");
  assert.equal(payment.status, "pending");
  assert.equal(payment.paidAt, null);
  assert.ok(payment.createdAt instanceof Date);
  assert.ok(payment.updatedAt instanceof Date);

  const paid = await Payment.create({
    booking: booking._id,
    user: player._id,
    amount: 900,
    currency: "inr",
    status: "paid",
    providerPaymentId: "pi_test_valid_1",
    paidAt: new Date("2026-03-10T10:00:00.000Z"),
  });
  assert.equal(paid.currency, "INR");
  assert.equal(paid.status, "paid");
  assert.equal(paid.providerPaymentId, "pi_test_valid_1");
  assert.ok(paid.paidAt instanceof Date);

  // References resolve through populate.
  const populated = await Payment.findById(payment._id)
    .populate<{ booking: { totalAmount: number; status: string } }>("booking")
    .populate<{ user: { email: string } }>("user");
  assert.equal(populated?.booking.totalAmount, 900);
  assert.equal(populated?.booking.status, "pending");
  assert.equal(populated?.user.email, "player-payment-valid@models.test");

  const base = {
    booking: booking._id,
    user: player._id,
    amount: 900,
  };

  await expectValidationError(
    Payment.create({ ...base, booking: undefined }),
    "booking",
  );
  await expectValidationError(Payment.create({ ...base, user: undefined }), "user");
  await expectValidationError(Payment.create({ ...base, amount: -1 }), "amount");
  await expectValidationError(
    Payment.create({ ...base, amount: undefined }),
    "amount",
  );
  await expectValidationError(
    Payment.create({ ...base, provider: "paypal" as never }),
    "provider",
  );
  await expectValidationError(
    Payment.create({ ...base, status: "completed" as never }),
    "status",
  );
  await expectValidationError(
    Payment.create({ ...base, currency: "RUPEE" }),
    "currency",
  );

  // Stage 5 adds a unique partial index: one booking may hold several payment
  // attempts, but at most one "paid" row — so each status gets its own booking.
  for (const status of ["pending", "paid", "failed", "refunded"] as const) {
    const { booking: statusBooking, player } = await createPaymentFixtures(
      `status-${status}`,
    );
    const created = await Payment.create({
      booking: statusBooking._id,
      user: player._id,
      amount: 900,
      status,
    });
    assert.equal(created.status, status);
  }
});

test("Payment model: providerPaymentId is unique only when present (sparse index)", async () => {
  const { player, booking } = await createPaymentFixtures("unique");

  // Pending payments without a gateway id must not collide.
  await Payment.create({ booking: booking._id, user: player._id, amount: 100 });
  await Payment.create({ booking: booking._id, user: player._id, amount: 200 });

  await Payment.create({
    booking: booking._id,
    user: player._id,
    amount: 300,
    providerPaymentId: "pi_unique_1",
  });
  await Payment.create({
    booking: booking._id,
    user: player._id,
    amount: 400,
    providerPaymentId: "pi_unique_2",
  });

  await expectDuplicateKeyError(
    Payment.create({
      booking: booking._id,
      user: player._id,
      amount: 500,
      providerPaymentId: "pi_unique_1",
    }),
  );

  assert.ok(
    hasIndex(Payment, { providerPaymentId: 1 }, { unique: true, sparse: true }),
  );
  assert.ok(
    hasIndex(Payment, { transactionId: 1 }, { unique: true, sparse: true }),
  );
  // Stage 5 replaced the plain booking index with this partial unique one:
  // it both speeds up "payments for this booking" and enforces one paid row.
  assert.ok(
    hasIndex(
      Payment,
      { booking: 1 },
      { unique: true, partialFilterExpression: { status: "paid" } },
    ),
  );
  assert.ok(hasIndex(Payment, { user: 1, createdAt: -1 }));
});

test("Payment model: a booking can hold many attempts but only one paid payment", async () => {
  const { player, booking } = await createPaymentFixtures("paid-once");

  await Payment.create({
    booking: booking._id,
    user: player._id,
    amount: 900,
    status: "paid",
    transactionId: "pi_paid_once_1",
  });

  // A second successful payment for the same booking is rejected by the DB.
  await expectDuplicateKeyError(
    Payment.create({
      booking: booking._id,
      user: player._id,
      amount: 900,
      status: "paid",
      transactionId: "pi_paid_once_2",
    }),
  );

  // Unpaid attempts (pending / failed) for the same booking are still allowed.
  await Payment.create({
    booking: booking._id,
    user: player._id,
    amount: 900,
    status: "pending",
  });
  await Payment.create({
    booking: booking._id,
    user: player._id,
    amount: 900,
    status: "failed",
  });
});
