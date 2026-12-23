import type { Request, Response } from "express";
import { getHealthReport } from "./health.service.js";

/**
 * GET /api/health
 * Returns 200 when the API and database are healthy, 503 otherwise.
 */
export function getHealth(_req: Request, res: Response): void {
  const report = getHealthReport();
  const isHealthy = report.status === "ok";

  res.status(isHealthy ? 200 : 503).json({
    success: isHealthy,
    message: isHealthy
      ? "TurfBook API is up and running"
      : "TurfBook API is running, but the database is not connected",
    data: report,
  });
}
