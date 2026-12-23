import mongoose from "mongoose";
import { env } from "./env.js";

export type DatabaseStatus =
  | "disconnected"
  | "connected"
  | "connecting"
  | "disconnecting";

// Mongoose exposes the connection state as a number (0-3).
const READY_STATE_LABELS: Record<number, DatabaseStatus> = {
  0: "disconnected",
  1: "connected",
  2: "connecting",
  3: "disconnecting",
};

/** Human-readable connection state, used by the health endpoint. */
export function getDatabaseStatus(): DatabaseStatus {
  return READY_STATE_LABELS[mongoose.connection.readyState] ?? "disconnected";
}

/**
 * Opens the MongoDB connection and logs lifecycle events.
 * The caller decides what to do if this promise rejects.
 */
export async function connectDatabase(): Promise<void> {
  mongoose.connection.on("connected", () => {
    console.log("MongoDB connected");
  });

  mongoose.connection.on("error", (error) => {
    console.error("MongoDB connection error:", error.message);
  });

  mongoose.connection.on("disconnected", () => {
    console.warn("MongoDB disconnected");
  });

  await mongoose.connect(env.MONGODB_URI, {
    // Fail quickly at startup instead of waiting 30 seconds for MongoDB.
    serverSelectionTimeoutMS: 5000,
  });
}

/** Closes the MongoDB connection during a graceful shutdown. */
export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
