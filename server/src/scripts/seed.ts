/**
 * Seeds one demo user for each role (player, owner, admin).
 *
 * Run with:  npm run seed
 * Optional:  SEED_DEMO_PASSWORD=YourPassword1 npm run seed
 *
 * The script is safe to re-run: existing demo accounts are updated in place.
 */
import { connectDatabase, disconnectDatabase } from "../config/database.js";
import type { UserRole } from "../constants/user.js";
import { User } from "../models/User.js";
import { hashPassword } from "../utils/password.js";

interface DemoUser {
  name: string;
  email: string;
  role: UserRole;
}

const DEFAULT_DEMO_PASSWORD = "Demo@1234";
const demoPassword = process.env.SEED_DEMO_PASSWORD ?? DEFAULT_DEMO_PASSWORD;

const DEMO_USERS: DemoUser[] = [
  { name: "Demo Player", email: "player@turfbook.dev", role: "player" },
  { name: "Demo Owner", email: "owner@turfbook.dev", role: "owner" },
  { name: "Demo Admin", email: "admin@turfbook.dev", role: "admin" },
];

async function seedDemoUsers(): Promise<void> {
  await connectDatabase();
  console.log("Seeding demo users...");

  for (const demo of DEMO_USERS) {
    const passwordHash = await hashPassword(demoPassword);
    const existingUser = await User.findOne({ email: demo.email });

    if (existingUser) {
      // Update the demo account so the documented credentials always work.
      existingUser.name = demo.name;
      existingUser.role = demo.role;
      existingUser.status = "active";
      existingUser.passwordHash = passwordHash;
      await existingUser.save();
    } else {
      await User.create({
        name: demo.name,
        email: demo.email,
        passwordHash,
        role: demo.role,
        status: "active",
      });
    }

    console.log(`  ${demo.role.padEnd(6)} -> ${demo.email}`);
  }

  console.log(`Done. ${DEMO_USERS.length} demo users are ready.`);
  console.log(
    `Password: ${
      process.env.SEED_DEMO_PASSWORD ? "value of SEED_DEMO_PASSWORD" : DEFAULT_DEMO_PASSWORD
    }`,
  );
}

async function main(): Promise<void> {
  try {
    await seedDemoUsers();
  } catch (error) {
    console.error("Failed to seed demo users:", error);
    process.exitCode = 1;
  } finally {
    await disconnectDatabase();
  }
}

void main();
