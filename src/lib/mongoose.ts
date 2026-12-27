/**
 * @file mongoose.ts
 * @brief The connection to MongoDB, shared by the whole server.
 */

import mongoose from "mongoose";

/** @brief How long to look for the database before giving up. */
const TIMEOUT_MS = 5000;

/** @brief The attempt in progress, so that simultaneous requests share one. */
let pending: Promise<void> | null = null;
/** @brief Whether a connection ever existed and may need closing. */
let hasConnected = false;

/**
 * @brief Opens a new connection and logs what to check if that fails.
 *
 * @throws Error when MONGODB_URL is missing or the database can't be reached.
 */
async function connect() {
  const url = process.env.MONGODB_URL;
  if (!url) throw new Error("MONGODB_URL is not set. See the README.");

  mongoose.set("strictQuery", true);
  try {
    // A dropped connection has to be closed before opening a new one
    if (hasConnected) await mongoose.disconnect();
    await mongoose.connect(url, { serverSelectionTimeoutMS: TIMEOUT_MS });
    hasConnected = true;
  } catch (error) {
    console.error(
      "Can't reach MongoDB. Check that MONGODB_URL is right, the database is " +
        "running and, on Atlas, that this machine's IP address is allowed " +
        "under Network Access.",
      error
    );
    throw new Error("Can't reach the database", { cause: error });
  }
}

/**
 * @brief Makes sure the database is connected. Call it before every query.
 *
 * Does nothing when a connection is already open.
 *
 * @returns A promise that resolves once connected.
 * @throws Error within seconds if connecting isn't possible.
 */
export async function connectToDB() {
  if (mongoose.connection.readyState === mongoose.ConnectionStates.connected) {
    return;
  }
  pending ??= connect().finally(() => {
    pending = null;
  });
  return pending;
}
