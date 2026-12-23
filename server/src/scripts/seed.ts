/**
 * Seeds one demo user for each role (player, owner, admin), four demo turfs
 * owned by the demo owner (three active, one hidden), and a handful of
 * upcoming demo slots for the active turfs (tomorrow and the day after, IST).
 *
 * Run with:  npm run seed
 * Optional:  SEED_DEMO_PASSWORD=YourPassword1 npm run seed
 *
 * The script is safe to re-run: existing demo accounts and turfs are updated
 * in place, and demo slots are only inserted when missing (booked slots are
 * never overwritten).
 */
import { connectDatabase, disconnectDatabase } from "../config/database.js";
import type { SlotStatus } from "../constants/booking.js";
import type { Sport } from "../constants/turf.js";
import type { UserRole } from "../constants/user.js";
import { Slot } from "../models/Slot.js";
import { Turf } from "../models/Turf.js";
import { User } from "../models/User.js";
import {
  parseDateOnly,
  todayDateOnly,
} from "../utils/bookingTime.js";
import { hashPassword } from "../utils/password.js";

interface DemoUser {
  name: string;
  email: string;
  role: UserRole;
}

interface DemoTurf {
  name: string;
  description: string;
  address: {
    line: string;
    city: string;
    state: string;
    pincode: string;
  };
  sports: Sport[];
  pricePerHour: number;
  openTime: string;
  closeTime: string;
  amenities: string[];
  images: string[];
  isActive: boolean;
}

const DEFAULT_DEMO_PASSWORD = "Demo@1234";
const demoPassword = process.env.SEED_DEMO_PASSWORD ?? DEFAULT_DEMO_PASSWORD;

const DEMO_USERS: DemoUser[] = [
  { name: "Demo Player", email: "player@turfbook.dev", role: "player" },
  { name: "Demo Owner", email: "owner@turfbook.dev", role: "owner" },
  { name: "Demo Admin", email: "admin@turfbook.dev", role: "admin" },
];

// All demo turfs belong to the demo owner. Photo URLs are optional — any
// image that fails to load falls back to the branded TurfBook placeholder.
const DEMO_TURFS: DemoTurf[] = [
  {
    name: "Greenfield Football Arena",
    description:
      "A full-size 7-a-side football turf with FIFA-quality artificial grass, bright floodlights for night games and covered seating for spectators. Cricket practice can also be booked on the adjacent lane.",
    address: {
      line: "Survey 42, Baner Road",
      city: "Pune",
      state: "Maharashtra",
      pincode: "411045",
    },
    sports: ["football", "cricket"],
    pricePerHour: 1200,
    openTime: "06:00",
    closeTime: "23:00",
    amenities: [
      "Floodlights",
      "Changing rooms",
      "Free parking",
      "Drinking water",
      "First-aid kit",
    ],
    images: [
      "https://images.unsplash.com/photo-1529900748604-07564a03e7a6?auto=format&fit=crop&w=1600&q=80",
      "https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1600&q=80",
    ],
    isActive: true,
  },
  {
    name: "SmashPoint Badminton Club",
    description:
      "Four wooden indoor badminton courts and two pickleball courts with professional LED lighting and cushioned flooring. Rackets and shuttles are available at the front desk.",
    address: {
      line: "2nd Floor, Pulse Sports Hub, Aundh",
      city: "Pune",
      state: "Maharashtra",
      pincode: "411007",
    },
    sports: ["badminton", "pickleball"],
    pricePerHour: 600,
    openTime: "05:30",
    closeTime: "22:30",
    amenities: [
      "Indoor courts",
      "Air conditioning",
      "Racket rental",
      "Shuttlecock counter",
      "Showers",
    ],
    images: [
      "https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=1600&q=80",
    ],
    isActive: true,
  },
  {
    name: "Marina Cricket Ground",
    description:
      "A turf wicket cricket ground with three practice nets, an electronic scoreboard and a covered pavilion. Floodlit evening matches and weekend tournaments are welcome.",
    address: {
      line: "Ground 7, Marine Drive",
      city: "Mumbai",
      state: "Maharashtra",
      pincode: "400020",
    },
    sports: ["cricket"],
    pricePerHour: 1800,
    openTime: "06:00",
    closeTime: "22:00",
    amenities: [
      "Turf wicket",
      "Practice nets",
      "Electronic scoreboard",
      "Pavilion seating",
      "Parking",
    ],
    images: [
      "https://images.unsplash.com/photo-1531415074968-036ba1b575da?auto=format&fit=crop&w=1600&q=80",
    ],
    isActive: true,
  },
  {
    name: "Aces Tennis Academy",
    description:
      "Two synthetic hard courts with dedicated coaching slots during the morning. Currently hidden from the public directory while the court surface is being resurfaced.",
    address: {
      line: "Lane 5, Koregaon Park",
      city: "Pune",
      state: "Maharashtra",
      pincode: "411001",
    },
    sports: ["tennis", "pickleball"],
    pricePerHour: 900,
    openTime: "06:00",
    closeTime: "21:00",
    amenities: [
      "Synthetic hard courts",
      "Coaching available",
      "Locker rooms",
      "Equipment rental",
    ],
    images: [
      "https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0?auto=format&fit=crop&w=1600&q=80",
    ],
    isActive: false,
  },
];

const DEMO_SLOT_WINDOWS: {
  startTime: string;
  endTime: string;
  status: SlotStatus;
}[] = [
  { startTime: "07:00", endTime: "08:00", status: "available" },
  { startTime: "08:00", endTime: "09:00", status: "available" },
  { startTime: "09:00", endTime: "10:00", status: "available" },
  { startTime: "10:00", endTime: "11:00", status: "blocked" },
];

const DEMO_SLOT_DAYS_AHEAD = [1, 2];

function addDaysToDateKey(dateKey: string, days: number): string {
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

async function seedDemoUsers(): Promise<string> {
  await connectDatabase();
  console.log("Seeding demo users...");

  let ownerId = "";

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
      if (demo.role === "owner") ownerId = existingUser._id.toString();
    } else {
      const created = await User.create({
        name: demo.name,
        email: demo.email,
        passwordHash,
        role: demo.role,
        status: "active",
      });
      if (demo.role === "owner") ownerId = created._id.toString();
    }

    console.log(`  ${demo.role.padEnd(6)} -> ${demo.email}`);
  }

  return ownerId;
}

async function seedDemoTurfs(ownerId: string): Promise<void> {
  console.log("Seeding demo turfs for owner@turfbook.dev...");

  for (const turf of DEMO_TURFS) {
    // Keyed by owner + name so re-running updates instead of duplicating.
    // Using findOne + save (instead of updateOne) runs full document
    // validation, which the closeTime > openTime rule relies on.
    const existing = await Turf.findOne({ owner: ownerId, name: turf.name });

    if (existing) {
      existing.set(turf);
      await existing.save();
      console.log(
        `  ${turf.isActive ? "active" : "hidden"} -> ${turf.name} (updated)`,
      );
    } else {
      await Turf.create({ ...turf, owner: ownerId });
      console.log(
        `  ${turf.isActive ? "active" : "hidden"} -> ${turf.name} (created)`,
      );
    }
  }

  console.log("Done. 3 demo users and 4 demo turfs are ready.");
  console.log(
    `Password: ${
      process.env.SEED_DEMO_PASSWORD ? "value of SEED_DEMO_PASSWORD" : DEFAULT_DEMO_PASSWORD
    }`,
  );
}

async function seedDemoSlots(ownerId: string): Promise<void> {
  console.log("Seeding upcoming demo slots (tomorrow and the day after)...");

  const activeTurfNames = DEMO_TURFS.filter((turf) => turf.isActive).map(
    (turf) => turf.name,
  );
  const turfs = await Turf.find({
    owner: ownerId,
    isActive: true,
    name: { $in: activeTurfNames },
  });

  const todayKey = todayDateOnly();
  let created = 0;
  let existing = 0;

  for (const turf of turfs) {
    for (const daysAhead of DEMO_SLOT_DAYS_AHEAD) {
      const dateKey = addDaysToDateKey(todayKey, daysAhead);
      const date = parseDateOnly(dateKey);
      if (!date) continue;

      for (const window of DEMO_SLOT_WINDOWS) {
        // Keyed by turf/date/startTime: never overwrites a slot that already
        // exists (for example one a player has booked).
        const result = await Slot.updateOne(
          { turf: turf._id, date, startTime: window.startTime },
          {
            $setOnInsert: {
              turf: turf._id,
              date,
              startTime: window.startTime,
              endTime: window.endTime,
              price: turf.pricePerHour,
              status: window.status,
            },
          },
          { upsert: true, runValidators: true, setDefaultsOnInsert: true },
        );

        if (result.upsertedCount > 0) created += 1;
        else existing += 1;
      }
    }
  }

  console.log(
    `  ${created} slot${created === 1 ? "" : "s"} created, ${existing} already existed across ${turfs.length} active turf${turfs.length === 1 ? "" : "s"}.`,
  );
}

async function main(): Promise<void> {
  try {
    const ownerId = await seedDemoUsers();
    await seedDemoTurfs(ownerId);
    await seedDemoSlots(ownerId);
  } catch (error) {
    console.error("Failed to seed demo data:", error);
    process.exitCode = 1;
  } finally {
    await disconnectDatabase();
  }
}

void main();
