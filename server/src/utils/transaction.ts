import mongoose, { type ClientSession } from "mongoose";

let cachedSupport: boolean | null = null;

/**
 * MongoDB multi-document transactions need a replica set (or a sharded
 * cluster). A local standalone `mongod` does not support them, so the booking
 * service combines this helper with atomic conditional updates that are safe
 * on their own when transactions are unavailable.
 */
async function transactionsSupported(): Promise<boolean> {
  if (cachedSupport !== null) return cachedSupport;

  try {
    const db = mongoose.connection.db;
    if (!db) {
      cachedSupport = false;
      return false;
    }

    const hello = await db.admin().command({ hello: 1 });
    cachedSupport = Boolean(hello.setName || hello.msg === "isdbgrid");
  } catch {
    cachedSupport = false;
  }

  return cachedSupport;
}

/**
 * Runs `work` inside a MongoDB transaction when the server supports it.
 * Otherwise `work` receives a null session and runs without a transaction.
 *
 * `work` must be safe to retry: `withTransaction` retries on transient
 * errors, and every state change is rolled back if an error is thrown.
 */
export async function runInTransaction<T>(
  work: (session: ClientSession | null) => Promise<T>,
): Promise<T> {
  if (!(await transactionsSupported())) {
    return work(null);
  }

  const session = await mongoose.startSession();

  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

/** Test helper: forget the cached transaction-support lookup. */
export function resetTransactionSupportCache(): void {
  cachedSupport = null;
}
