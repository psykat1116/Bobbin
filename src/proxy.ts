/**
 * @file proxy.ts
 * @brief Makes the Clerk session available to every request.
 *
 * Runs before each page, action and handler. It doesn't protect anything:
 * access is checked where the data is used, in each page, server action and
 * route handler.
 */

import { clerkMiddleware } from "@clerk/nextjs/server";

/** @brief Attaches the Clerk session to the request, for `auth()` to read. */
export default clerkMiddleware();

/**
 * @brief Which requests pass through the proxy: all pages and API routes, but
 *   not files such as images or anything under `_next`.
 */
export const config = {
  matcher: ["/((?!.+\\.[\\w]+$|_next).*)", "/", "/(api|trpc)(.*)"],
};
