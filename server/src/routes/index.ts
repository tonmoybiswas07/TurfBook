import { Router } from "express";
import { authRouter } from "../modules/auth/auth.routes.js";
import { bookingRouter } from "../modules/bookings/booking.routes.js";
import { dashboardRouter } from "../modules/dashboard/dashboard.routes.js";
import { healthRouter } from "../modules/health/health.routes.js";
import { slotRouter } from "../modules/slots/slot.routes.js";
import { turfRouter } from "../modules/turfs/turf.routes.js";

/**
 * Central API router. Every feature module gets mounted here under `/api`.
 * Payment routes arrive in a later stage.
 */
export const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/auth", authRouter);
apiRouter.use("/dashboard", dashboardRouter);
apiRouter.use("/turfs", turfRouter);
apiRouter.use("/slots", slotRouter);
apiRouter.use("/bookings", bookingRouter);
