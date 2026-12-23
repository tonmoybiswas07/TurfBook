import { app } from "./app.js";
import { connectDatabase, disconnectDatabase } from "./config/database.js";
import { env } from "./config/env.js";
// Register Mongoose models (and their indexes) when the server starts.
import "./models/index.js";

async function startServer(): Promise<void> {
  // Try to connect to MongoDB first. If it is unavailable, the API still
  // starts so that /api/health can report the problem honestly.
  try {
    await connectDatabase();
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.warn(`Could not connect to MongoDB: ${message}`);
    console.warn(
      "API will start anyway. GET /api/health will report a degraded status.",
    );
  }

  const server = app.listen(env.PORT, () => {
    console.log(`TurfBook API running at http://localhost:${env.PORT}`);
    console.log(`Health check:  http://localhost:${env.PORT}/api/health`);
    console.log(`Environment:   ${env.NODE_ENV}`);
  });

  // Close the HTTP server and database connection cleanly on Ctrl+C / SIGTERM.
  const shutdown = (signal: NodeJS.Signals): void => {
    console.log(`\n${signal} received. Shutting down...`);

    server.close(() => {
      disconnectDatabase()
        .catch((error: unknown) => {
          console.error("Failed to disconnect MongoDB:", error);
        })
        .finally(() => {
          process.exit(0);
        });
    });
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

void startServer();
