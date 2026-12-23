import { Router } from "express";
import { authorizeRoles } from "../../middleware/authorizeRoles.js";
import { checkBlocked } from "../../middleware/checkBlocked.js";
import { verifyToken } from "../../middleware/verifyToken.js";
import {
  adminDashboard,
  ownerDashboard,
  playerDashboard,
} from "./dashboard.controller.js";

export const dashboardRouter = Router();

// Every dashboard route needs a valid session and an active account.
dashboardRouter.use(verifyToken, checkBlocked);

// Each role can only open its own dashboard placeholder.
dashboardRouter.get("/player", authorizeRoles("player"), playerDashboard);
dashboardRouter.get("/owner", authorizeRoles("owner"), ownerDashboard);
dashboardRouter.get("/admin", authorizeRoles("admin"), adminDashboard);
