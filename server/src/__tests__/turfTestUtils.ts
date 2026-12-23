/**
 * Small helpers shared by the Stage 3 turf test files.
 * This file is not a test suite (it does not end in `.test.ts`).
 */
import type { UserRole, UserStatus } from "../constants/user.js";
import type { TestApp } from "./helpers.js";
import { hashTestPassword } from "./helpers.js";

export interface TestUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  status: UserStatus;
}

/** Inserts a user directly into the test database with a known password. */
export async function createTestUser(
  ctx: TestApp,
  options: {
    email: string;
    role: UserRole;
    status?: UserStatus;
    name?: string;
  },
): Promise<TestUser> {
  const user = await ctx.models.User.create({
    name: options.name ?? `Test ${options.role}`,
    email: options.email,
    passwordHash: await hashTestPassword(),
    role: options.role,
    status: options.status ?? "active",
  });

  return {
    id: user._id.toString(),
    email: user.email,
    name: user.name,
    role: user.role,
    status: user.status,
  };
}

/** A valid POST /api/turfs body; spread overrides to test one rule at a time. */
export function validTurfBody(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    name: "Green Field Arena",
    description: "A floodlit 5-a-side football turf.",
    address: {
      line: "12 Stadium Road",
      city: "Pune",
      state: "Maharashtra",
      pincode: "411001",
    },
    sports: ["football", "cricket"],
    pricePerHour: 1200,
    openTime: "06:00",
    closeTime: "23:00",
    amenities: ["Floodlights", "Parking", "Changing rooms"],
    images: ["https://example.com/turf.jpg"],
    isActive: true,
    ...overrides,
  };
}

/** Inserts a turf directly (used to build list fixtures quickly). */
export async function insertTurf(
  ctx: TestApp,
  ownerId: string,
  overrides: Record<string, unknown> = {},
) {
  return ctx.models.Turf.create({
    ...validTurfBody(),
    owner: ownerId,
    ...overrides,
  });
}
