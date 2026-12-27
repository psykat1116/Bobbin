/**
 * @file urls.ts
 * @brief Addresses and secrets of the test setup. Keep in step with the ports
 *   in server.mjs.
 */

/** @brief The app under test. */
export const APP_URL = "http://localhost:3210";
/** @brief The same build, started without an upload token. */
export const NO_UPLOADS_URL = "http://localhost:3211";
/** @brief The stand-ins for UploadThing and Clerk. */
export const SERVICES_URL = "http://localhost:3310";
/** @brief The public address the app is told it has. */
export const SITE_URL = "https://bobbin.example";
/** @brief The temporary database. */
export const MONGODB_URL = "mongodb://127.0.0.1:27110/e2e";
/** @brief Signs the webhooks the tests send. Not a real secret. */
export const WEBHOOK_SECRET = "whsec_ZTJlLXdlYmhvb2stc2VjcmV0";
