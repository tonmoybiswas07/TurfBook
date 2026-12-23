import { Router } from "express";
import { authRouter } from "../modules/auth/auth.routes.js";
import { dashboardRouter } from "../modules/dashboard/dashboard.routes.js";
import { healthRouter } from "../modules/health/health.routes.js";
import { turfRouter } from "../modules/turfs/turf.routes.js";

/**
 * Central API router. Every feature module gets mounted here under `/api`.
 * Later stages will add slots, bookings and payments routers.
 */
export const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/auth", authRouter);
apiRouter.use("/dashboard", dashboardRouter);
apiRouter.use("/turfs", turfRouter);
