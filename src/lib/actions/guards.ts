/**
 * @file guards.ts
 * @brief Checks every server action starts with.
 */

import "server-only";
import * as z from "zod";

import { getViewerId } from "../session";

/**
 * @brief Accepts only a plain Mongo _id.
 *
 * Rejects anything else, such as a Mongo query object.
 */
export const objectId = z.string().regex(/^[a-f\d]{24}$/i);

/**
 * @brief Finds out who is calling the action.
 *
 * @returns The person's Mongo _id.
 * @throws Error when nobody is signed in, or they haven't finished onboarding.
 */
export async function requireViewerId() {
  const viewerId = await getViewerId();
  if (!viewerId) throw new Error("Unauthorized");
  return viewerId;
}
