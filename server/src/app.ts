import cors from "cors";
import express from "express";
import { env } from "./config/env.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { notFoundHandler } from "./middleware/notFoundHandler.js";
import { apiRouter } from "./routes/index.js";

export const app = express();

// Small security touches: hide the Express fingerprint and only trust
// requests coming from our Next.js client.
app.disable("x-powered-by");
app.use(
  cors({
    // Only the configured client origin is allowed. Requests from any other
    // origin do not receive CORS approval headers.
    origin: [env.CLIENT_URL],
    credentials: true,
  }),
);

// Parse JSON and URL-encoded request bodies.
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

// All API routes live under /api.
app.use("/api", apiRouter);

// 404 handler for unknown routes, followed by the global error handler.
app.use(notFoundHandler);
app.use(errorHandler);
