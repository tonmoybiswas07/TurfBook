import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import { env } from "./config/env.js";
import { csrfProtection } from "./middleware/csrfProtection.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { notFoundHandler } from "./middleware/notFoundHandler.js";
import { stripeWebhookRouter } from "./modules/payments/payment.routes.js";
import { apiRouter } from "./routes/index.js";

export const app = express();

// Hide the Express fingerprint. Behind a proxy in production, trust one hop
// so rate limiting and secure cookies see the real client connection.
app.disable("x-powered-by");
app.set("trust proxy", env.NODE_ENV === "production" ? 1 : false);

// Allow ONLY the configured client origin, and allow cookies to be sent.
app.use(
  cors({
    origin: [env.CLIENT_URL],
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "X-CSRF-Token"],
  }),
);

// Stripe webhooks arrive server-to-server with no cookies at all. The raw
// body is required to verify the Stripe-Signature header, and there is no
// CSRF token to check — so this route is mounted BEFORE express.json() and
// the CSRF middleware (both would otherwise break it).
app.use(
  "/api/payments/webhook",
  express.raw({ type: "application/json", limit: "1mb" }),
  stripeWebhookRouter,
);

// Parse JSON and URL-encoded request bodies, plus cookies.
// (Webhook requests are already parsed as a Buffer above and are skipped.)
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// CSRF protection for every state-changing /api request (double-submit
// cookie). The Stripe webhook above is already handled by then.
app.use("/api", csrfProtection);

// All API routes live under /api.
app.use("/api", apiRouter);

// 404 handler for unknown routes, followed by the global error handler.
app.use(notFoundHandler);
app.use(errorHandler);
