import type { Request, RequestHandler, Response } from "express";
import type { UserRole } from "../../constants/user.js";

interface DashboardContent {
  title: string;
  message: string;
  upcoming: string[];
}

/**
 * Role-specific dashboard summary. `upcoming` lists what the role can do
 * right now (Stage 3: turf directory and turf management). Slot booking,
 * payments and admin user controls arrive in the next phase.
 */
const DASHBOARD_CONTENT: Record<UserRole, DashboardContent> = {
  player: {
    title: "Player dashboard",
    message:
      "Browse verified turfs, compare prices and find the right pitch for your next game. Slot booking and payments arrive in the next phase.",
    upcoming: [
      "Search the public turf directory",
      "Filter by city, sport and price",
      "View venue details and amenities",
    ],
  },
  owner: {
    title: "Owner dashboard",
    message:
      "Create and manage your venues from one place. Slot availability, bookings and payouts arrive in the next phase.",
    upcoming: [
      "Add and publish your turfs",
      "Update pricing, hours and amenities",
      "Hide a listing from the public directory",
    ],
  },
  admin: {
    title: "Admin dashboard",
    message:
      "Oversee every turf listed on TurfBook. User management, bookings and payment controls arrive in the next phase.",
    upcoming: [
      "Review and manage every turf",
      "Edit any listing's details or visibility",
      "Remove listings that break the rules",
    ],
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
