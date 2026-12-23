import type { Request, RequestHandler, Response } from "express";
import type { UserRole } from "../../constants/user.js";

interface DashboardContent {
  title: string;
  message: string;
  upcoming: string[];
}

/**
 * Minimal placeholder content for each role.
 * Real booking, turf-management and admin features arrive in the next stage.
 */
const DASHBOARD_CONTENT: Record<UserRole, DashboardContent> = {
  player: {
    title: "Player dashboard",
    message:
      "Find a turf, pick a slot and get on the pitch. Booking tools arrive in Stage 3.",
    upcoming: ["Browse verified turfs", "Book open slots", "Pay securely with Stripe"],
  },
  owner: {
    title: "Owner dashboard",
    message:
      "Manage your venue, slots and earnings from one place. Venue tools arrive in Stage 3.",
    upcoming: ["Publish your turfs", "Set availability and pricing", "Track bookings and payouts"],
  },
  admin: {
    title: "Admin dashboard",
    message:
      "Keep TurfBook fair and running smoothly. Platform controls arrive in Stage 3.",
    upcoming: ["Manage users and roles", "Approve turf listings", "Monitor bookings and payments"],
  },
};

/** Builds the handler for one role's placeholder dashboard endpoint. */
function createDashboardHandler(role: UserRole): RequestHandler {
  return (req: Request, res: Response): void => {
    const content = DASHBOARD_CONTENT[role];

    res.status(200).json({
      success: true,
      message: `${content.title} access granted`,
      data: {
        role,
        ...content,
        user: req.user,
      },
    });
  };
}

export const playerDashboard = createDashboardHandler("player");
export const ownerDashboard = createDashboardHandler("owner");
export const adminDashboard = createDashboardHandler("admin");
