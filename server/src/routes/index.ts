import { Router } from "express";
import { authRouter } from "../modules/auth/auth.routes.js";
import { bookingRouter } from "../modules/bookings/booking.routes.js";
import { dashboardRouter } from "../modules/dashboard/dashboard.routes.js";
import { healthRouter } from "../modules/health/health.routes.js";
import { paymentRouter } from "../modules/payments/payment.routes.js";
import { slotRouter } from "../modules/slots/slot.routes.js";
import { turfRouter } from "../modules/turfs/turf.routes.js";
import { userRouter } from "../modules/users/user.routes.js";

/**
 * Central API router. Every feature module gets mounted here under `/api`.
 * The Stripe webhook is NOT here — it needs the raw body and no CSRF, so it
 * is mounted directly in app.ts before the JSON parser and CSRF middleware.
 */
export const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/auth", authRouter);
apiRouter.use("/dashboard", dashboardRouter);
apiRouter.use("/turfs", turfRouter);
apiRouter.use("/slots", slotRouter);
apiRouter.use("/bookings", bookingRouter);
apiRouter.use("/payments", paymentRouter);
apiRouter.use("/users", userRouter);
