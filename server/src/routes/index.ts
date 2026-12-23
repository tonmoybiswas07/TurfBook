import { Router } from "express";
import { healthRouter } from "../modules/health/health.routes.js";

/**
 * Central API router. Every feature module gets mounted here under `/api`.
 * Later stages will add auth, turfs, bookings and payments routers.
 */
export const apiRouter = Router();

apiRouter.use("/health", healthRouter);
