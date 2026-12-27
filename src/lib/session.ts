/**
 * @file session.ts
 * @brief Who is signed in, and what they need before they can continue.
 */

import "server-only";
import { cache } from "react";
import { auth, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

import { ensureCommunity } from "./data/community";
import { fetchUser } from "./data/user";

/**
 * @brief Guards a private page: only people with a finished profile get past
 *   it.
 *
 * Redirects to sign in or onboarding otherwise. Call it at the top of the
 * page.
 *
 * @returns The person's Clerk record as `user` and their database record as
 *   `userInfo`.
 */
export async function requireOnboardedUser() {
  await auth.protect();
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  const userInfo = await fetchUser(user.id);
  if (!userInfo?.onboarded) redirect("/onboarding");
  return { user, userInfo };
}

/** @brief Whoever is looking at the page. */
export interface Viewer {
  /** Mongo _id */
  id: string;
  /** Mongo _ids of the people they follow */
  followingIds: Set<string>;
}

/**
 * @brief Finds out who is looking, without requiring anyone to be signed in.
 *
 * Cached per request, so any number of components can call it.
 *
 * @returns The viewer, or null if they can't interact yet: signed out, or not
 *   onboarded.
 */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const { userId } = await auth();
  if (!userId) return null;
  const user = await fetchUser(userId);
  if (!user?.onboarded) return null;
  return {
    id: String(user._id),
    followingIds: new Set(
      user.following.map((follow: any) => String(follow.user))
    ),
  };
});

/**
 * @brief Shortcut for the viewer's Mongo _id.
 *
 * @returns The id, or null if they can't interact yet.
 */
export async function getViewerId() {
  return (await getViewer())?.id ?? null;
}

/**
 * @brief Makes sure the community the viewer has selected in Clerk's switcher
 *   exists here, with the viewer as a member.
 */
export async function syncActiveCommunity() {
  const [{ orgId }, viewer] = await Promise.all([auth(), getViewer()]);
  if (orgId && viewer) await ensureCommunity(orgId, viewer.id);
}
