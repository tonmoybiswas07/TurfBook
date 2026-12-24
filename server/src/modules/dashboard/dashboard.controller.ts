import type { Request, RequestHandler, Response } from "express";
import type { UserRole } from "../../constants/user.js";
import { AppError } from "../../utils/AppError.js";
import type { PublicUser } from "../../utils/publicUser.js";
import {
  getAdminDashboard,
  getOwnerDashboard,
  getPlayerDashboard,
} from "./dashboard.service.js";

interface DashboardContent {
  title: string;
  message: string;
  upcoming: string[];
}

/**
 * Role-specific dashboard copy. The numbers shown under it are never
 * hardcoded: every stat is counted from MongoDB when the request arrives
 * (Stage 6).
 */
const DASHBOARD_CONTENT: Record<UserRole, DashboardContent> = {
  player: {
    title: "Player dashboard",
    message:
      "Browse verified turfs, pick an open slot and send a booking request, then pay online securely with Stripe. Your booking and payment totals below come straight from the database.",
    upcoming: [
      "Search the public turf directory",
      "Choose an open slot and send a booking request",
      "Pay for eligible bookings and review your payment history",
    ],
  },
  owner: {
    title: "Owner dashboard",
    message:
      "Create and manage your venues, publish hourly slots and review booking requests from one place. Earnings below only count payments that Stripe confirmed.",
    upcoming: [
      "Add and publish your turfs",
      "Create, edit, block or remove hourly slots",
      "Approve, reject or complete player booking requests",
    ],
  },
  admin: {
    title: "Admin dashboard",
    message:
      "Oversee every user, turf, booking and confirmed payment on TurfBook from one place, and manage who can use the platform.",
    upcoming: [
      "Search, promote or block user accounts",
      "Review and manage every turf, slot and booking",
      "Audit payment records and platform revenue",
    ],
  },
};

/** The logged-in user attached by `verifyToken`. */
function requireUser(req: Request): PublicUser {
  if (!req.user) {
    throw new AppError(401, "You are not logged in. Please log in to continue.");
  }
  return req.user;
}

/**
 * Builds the handler for one role's dashboard endpoint: it re-checks the
 * session, loads that role's statistics from MongoDB and returns them with
 * the static copy.
 */
function createDashboardHandler<TStats, TRecent>(
  role: UserRole,
  load: (
    user: PublicUser,
  ) => Promise<{ stats: TStats; recent: TRecent }>,
): RequestHandler {
  return async (req: Request, res: Response): Promise<void> => {
    const user = requireUser(req);
    const content = DASHBOARD_CONTENT[role];
    const { stats, recent } = await load(user);

    res.status(200).json({
      success: true,
      message: `${content.title} access granted`,
      data: {
        role,
        ...content,
        user,
        stats,
        recent,
      },
    });
  };
}

export const playerDashboard = createDashboardHandler(
  "player",
  getPlayerDashboard,
);
export const ownerDashboard = createDashboardHandler(
  "owner",
  getOwnerDashboard,
);
export const adminDashboard = createDashboardHandler(
  "admin",
  getAdminDashboard,
);
