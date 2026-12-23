import { getDatabaseStatus, type DatabaseStatus } from "../../config/database.js";
import { env } from "../../config/env.js";

export interface HealthReport {
  status: "ok" | "degraded";
  service: string;
  environment: string;
  uptime: number;
  timestamp: string;
  database: {
    status: DatabaseStatus;
  };
}

/**
 * Builds a snapshot of the API's current health.
 * The API is "ok" only when the database connection is ready.
 */
export function getHealthReport(): HealthReport {
  const databaseStatus = getDatabaseStatus();
  const isHealthy = databaseStatus === "connected";

  return {
    status: isHealthy ? "ok" : "degraded",
    service: "TurfBook API",
    environment: env.NODE_ENV,
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    database: {
      status: databaseStatus,
    },
  };
}
