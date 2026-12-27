/**
 * @file community.actions.ts
 * @brief Server actions for joining communities.
 *
 * Anyone can call these with a POST request, so arguments are untrusted and
 * the acting person always comes from the session.
 */

"use server";
import { revalidatePath } from "next/cache";
import * as z from "zod";

import { admitMember, isCommunityAdmin } from "../data/community";
import Community from "../models/community.model";
import User from "../models/user.model";
import { objectId, requireViewerId } from "./guards";
import type { ActionResult } from "./types";

/** @brief Accepts only a Clerk organization id. */
const communityId = z.string().regex(/^org_\w{1,100}$/);

/**
 * @brief Asks to join a community, or takes the request back.
 *
 * Asking twice, or as a member, changes nothing.
 *
 * @param id Clerk organization id of the community.
 * @param requested True to ask, false to take it back.
 */
export async function setJoinRequested(
  id: string,
  requested: boolean
): Promise<void> {
  const viewerId = await requireViewerId();
  const request = { requests: { user: viewerId } };
  const community = { id: communityId.parse(id) };
  if (z.boolean().parse(requested)) {
    await Community.updateOne(
      {
        ...community,
        members: { $ne: viewerId },
        "requests.user": { $ne: viewerId },
      },
      { $push: request }
    );
  } else {
    await Community.updateOne(community, { $pull: request });
  }
  revalidatePath("/", "layout");
}

/**
 * @brief Lets someone who asked into the community, or turns them down.
 *
 * Only for admins. Approving adds the person in Clerk first, because Clerk
 * decides who is a member. If that fails, the request stays open.
 *
 * @param id Clerk organization id of the community.
 * @param personId Mongo _id of the person who asked.
 * @param accept True to let them in, false to decline.
 * @returns An error to show, for example when the organization is full.
 */
export async function answerJoinRequest(
  id: string,
  personId: string,
  accept: boolean
): Promise<ActionResult> {
  await requireViewerId();
  const orgId = communityId.parse(id);
  const user = objectId.parse(personId);
  if (!(await isCommunityAdmin(orgId))) {
    return { error: "Only an admin of the community can do that." };
  }
  const community = await Community.findOne({
    id: orgId,
    "requests.user": user,
  });
  // Taken back, or answered by another admin
  if (!community) {
    revalidatePath("/", "layout");
    return { error: "That request is no longer open." };
  }

  if (z.boolean().parse(accept)) {
    const person = await User.findById(user, { id: 1 });
    try {
      if (person) await admitMember(community, person.id);
    } catch (error: any) {
      console.error(`Couldn't add a member to ${orgId} in Clerk:`, error);
      return {
        error:
          error.errors?.[0]?.longMessage ??
          "They couldn't be added. Try again.",
      };
    }
  } else {
    await Community.updateOne(
      { _id: community._id },
      { $pull: { requests: { user } } }
    );
  }
  revalidatePath("/", "layout");
  return {};
}
