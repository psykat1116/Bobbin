/**
 * @file user.actions.ts
 * @brief Server actions for profiles, follows and read activity.
 *
 * Anyone can call these with a POST request, so arguments are untrusted and
 * the acting person always comes from the session.
 */

"use server";
import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import * as z from "zod";

import User from "../models/user.model";
import { isAllowedImage } from "../imageHosts";
import { connectToDB } from "../mongoose";
import { userValidation } from "../Validation/user";
import { objectId, requireViewerId } from "./guards";
import type { ActionResult } from "./types";

/**
 * @brief Creates or updates the signed-in person's own profile.
 *
 * Also completes onboarding.
 *
 * @param values The fields of the profile form.
 * @returns An error to show, for example when the username is taken.
 * @throws Error when nobody is signed in.
 */
export async function updateUser(
  values: z.infer<typeof userValidation>
): Promise<ActionResult> {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  const parsed = userValidation.safeParse(values);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { username, name, bio, profile_photo: image } = parsed.data;
  if (!isAllowedImage(image)) return { error: "Upload a profile photo." };

  await connectToDB();
  const save = () =>
    User.updateOne(
      { id: userId },
      { username: username.toLowerCase(), name, bio, image, onboarded: true },
      { upsert: true }
    );
  try {
    await save().catch((error) => {
      // Two first-time submissions raced and the other one created the
      // profile, so this one is now a plain update
      if (error.code === 11000 && error.keyPattern?.id) return save();
      throw error;
    });
  } catch (error: any) {
    if (error.code === 11000) {
      return { error: "That username is taken. Try another." };
    }
    throw error;
  }
  revalidatePath("/", "layout");
  return {};
}

/**
 * @brief Follows or unfollows someone.
 *
 * Takes the wanted state instead of toggling, so a repeated request is
 * harmless.
 *
 * @param targetId Mongo _id of the other person.
 * @param follow True to follow, false to unfollow.
 * @throws Error when the person doesn't exist or is the caller.
 */
export async function setFollowing(
  targetId: string,
  follow: boolean
): Promise<void> {
  const viewerId = await requireViewerId();
  const target = objectId.parse(targetId).toLowerCase();

  if (z.boolean().parse(follow)) {
    if (target === viewerId) throw new Error("You can't follow yourself");
    if (!(await User.exists({ _id: target, onboarded: true }))) {
      throw new Error("User not found");
    }
    // The filter keeps a double click from adding a second follow
    await User.updateOne(
      { _id: viewerId, "following.user": { $ne: target } },
      { $push: { following: { user: target } } }
    );
  } else {
    await User.updateOne(
      { _id: viewerId },
      { $pull: { following: { user: target } } }
    );
  }
  revalidatePath("/", "layout");
}

/**
 * @brief Marks activity as read, up to the moment the page was opened.
 *
 * Doesn't refresh the page, so what was new stays marked while it is open.
 *
 * @param until When the page was opened, as an ISO date. Anything later stays
 *   unread.
 */
export async function markActivitySeen(until: string): Promise<void> {
  const viewerId = await requireViewerId();
  const seenAt = new Date(z.iso.datetime().parse(until));
  await User.updateOne(
    { _id: viewerId },
    // $max: a tab that was opened earlier can't bring activity back
    { $max: { activitySeenAt: new Date(Math.min(+seenAt, Date.now())) } }
  );
}
