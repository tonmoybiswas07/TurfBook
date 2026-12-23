import type { Request, RequestHandler, Response } from "express";
import type { UserRole } from "../../constants/user.js";

interface DashboardContent {
  title: string;
  message: string;
  upcoming: string[];
}

/**
 * Role-specific dashboard summary. `upcoming` lists what the role can do
 * right now (Stage 4: turf directory, slot management and booking requests).
 * Online payments and admin user controls arrive in a later phase.
 */
const DASHBOARD_CONTENT: Record<UserRole, DashboardContent> = {
  player: {
    title: "Player dashboard",
    message:
      "Browse verified turfs, pick an open slot and send a booking request. Track approvals and cancel from My bookings. Online payments arrive in a later phase.",
    upcoming: [
      "Search the public turf directory",
      "Choose an open slot and send a booking request",
      "Track status, view details and cancel eligible bookings",
    ],
  },
  owner: {
    title: "Owner dashboard",
    message:
      "Create and manage your venues, publish hourly slots and review booking requests from one place. Online payments and payouts arrive in a later phase.",
    upcoming: [
      "Add and publish your turfs",
      "Create, edit, block or remove hourly slots",
      "Approve, reject or complete player booking requests",
    ],
  },
  admin: {
    title: "Admin dashboard",
    message:
      "Oversee every turf, slot and booking on TurfBook. Online payments and user management controls arrive in a later phase.",
    upcoming: [
      "Review and manage every turf",
      "Manage hourly slots for any venue",
      "Approve, reject, cancel or complete any booking",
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
