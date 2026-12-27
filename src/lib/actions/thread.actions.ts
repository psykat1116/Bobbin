/**
 * @file thread.actions.ts
 * @brief Server actions for threads: post, reply, like, repost, save, edit and
 *   delete.
 *
 * Anyone can call these with a POST request, even if no button does. Arguments
 * are untrusted, and the acting person always comes from the session.
 */

"use server";
import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { Types } from "mongoose";
import * as z from "zod";

import { ensureCommunity } from "../data/community";
import { deleteThreadTree } from "../data/thread";
import { claimPhotos, deletePhotos } from "../data/upload";
import { findMentions } from "../mentions";
import { findTopics } from "../topics";
import Community from "../models/community.model";
import Thread from "../models/thread.model";
import User from "../models/user.model";
import type { PhotoRef } from "../photos";
import { EDIT_WINDOW_MINUTES, isEditable } from "../utils";
import { photosValidation, threadValidation } from "../Validation/thread";
import { objectId, requireViewerId } from "./guards";
import type { ActionResult } from "./types";

/**
 * @brief Checks a thread's text against the form's rules.
 *
 * @param text Whatever the browser sent.
 * @param hasPhotos Whether photos are attached, which makes text optional.
 * @returns Zod's result: the trimmed text, or the problem.
 */
function parseText(text: unknown, hasPhotos: boolean) {
  return threadValidation(hasPhotos).shape.thread.safeParse(text);
}

/** @brief Shown when a photo isn't the person's own or was already used. */
const PHOTOS_GONE = "Those photos couldn't be attached. Add them again.";

/**
 * @brief Looks up the people a text mentions, for storing on the thread.
 *
 * @param text The text of the thread.
 * @returns One entry per existing person. Unknown usernames are left out.
 */
async function resolveMentions(text: string) {
  const usernames = findMentions(text);
  if (usernames.length === 0) return [];
  const people = await User.find(
    { username: { $in: usernames }, onboarded: true },
    { username: 1 }
  );
  return people.map(({ _id, username }) => ({ user: _id, username }));
}

/** @brief Makes every page show current data after a change. */
function refreshPages() {
  // Threads show up in feeds, profiles, communities and activity
  revalidatePath("/", "layout");
}

/**
 * @brief Posts a new thread, optionally with photos, in a community or quoting
 *   another thread.
 *
 * Photos are claimed before the thread is created, so nobody can attach
 * someone else's upload.
 *
 * @param text The text. Can be empty when there are photos.
 * @param photos Uploaded photos, in display order.
 * @param communityId Clerk id of the community to post in, or null. Has to be
 *   the one selected in Clerk's switcher.
 * @param quotedId Mongo _id of the thread to quote, or null.
 * @returns An error to show, or an empty object once posted.
 */
export async function createThread(
  text: string,
  photos: PhotoRef[],
  communityId: string | null,
  quotedId: string | null
): Promise<ActionResult> {
  const viewerId = await requireViewerId();
  const quoteOf = objectId.nullable().parse(quotedId);
  const { userId, orgId } = await auth();
  const photoRefs = photosValidation.parse(photos);
  const parsed = parseText(text, photoRefs.length > 0);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  if (quoteOf && !(await Thread.exists({ _id: quoteOf }))) {
    return { error: "The thread you're quoting was deleted." };
  }
  let community = null;
  if (communityId !== null) {
    // Clerk only sets orgId for organizations the user belongs to
    if (communityId !== orgId) {
      return { error: "You're not posting as a member of that community." };
    }
    community = await ensureCommunity(orgId, viewerId);
    if (!community) {
      return { error: "That community couldn't be loaded. Try again." };
    }
  }

  const _id = new Types.ObjectId();
  const images = await claimPhotos(_id, userId!, photoRefs);
  if (!images) return { error: PHOTOS_GONE };

  const thread = await Thread.create({
    _id,
    text: parsed.data,
    images,
    author: viewerId,
    community: community?._id ?? null,
    mentions: await resolveMentions(parsed.data),
    topics: findTopics(parsed.data),
    ...(quoteOf && { quoteOf }),
  });
  if (community) {
    await Community.updateOne(
      { _id: community._id },
      { $push: { threads: thread._id } }
    );
  }
  await User.updateOne({ _id: viewerId }, { $push: { threads: thread._id } });
  refreshPages();
  return {};
}

/**
 * @brief Posts a reply to a thread or to another reply.
 *
 * @param threadId Mongo _id of the thread to reply to.
 * @param text The text. Can be empty when there are photos.
 * @param photos Uploaded photos, in display order.
 * @returns An error to show, or an empty object once posted.
 */
export async function addCommentToThread(
  threadId: string,
  text: string,
  photos: PhotoRef[]
): Promise<ActionResult> {
  const viewerId = await requireViewerId();
  const { userId } = await auth();
  const parentId = objectId.parse(threadId);
  const photoRefs = photosValidation.parse(photos);
  const parsed = parseText(text, photoRefs.length > 0);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  if (!(await Thread.exists({ _id: parentId }))) {
    return { error: "This thread was deleted." };
  }
  const _id = new Types.ObjectId();
  const images = await claimPhotos(_id, userId!, photoRefs);
  if (!images) return { error: PHOTOS_GONE };

  const reply = await Thread.create({
    _id,
    text: parsed.data,
    images,
    author: viewerId,
    mentions: await resolveMentions(parsed.data),
    topics: findTopics(parsed.data),
    parentId,
  });
  await Thread.updateOne({ _id: parentId }, { $push: { children: reply._id } });
  refreshPages();
  return {};
}

/**
 * @brief Adds or removes the person's own like, repost or save.
 *
 * @param list Which list on the thread to change.
 * @param threadId Mongo _id of the thread, still unchecked.
 * @param on The wanted state, still unchecked.
 */
async function setReaction(
  list: "likes" | "reposts" | "saves",
  threadId: unknown,
  on: unknown
) {
  const viewerId = await requireViewerId();
  const _id = objectId.parse(threadId);
  const entry = { [list]: { user: viewerId } };
  if (z.boolean().parse(on)) {
    // The filter keeps a double click from adding a second entry
    await Thread.updateOne(
      { _id, [`${list}.user`]: { $ne: viewerId } },
      { $push: entry }
    );
  } else {
    await Thread.updateOne({ _id }, { $pull: entry });
  }
  refreshPages();
}

/**
 * @brief Likes a thread, or takes the like back.
 *
 * Takes the wanted state instead of toggling, so a repeated request is
 * harmless.
 *
 * @param threadId Mongo _id of the thread.
 * @param liked True to like.
 */
export async function setThreadLiked(
  threadId: string,
  liked: boolean
): Promise<void> {
  await setReaction("likes", threadId, liked);
}

/**
 * @brief Reposts a thread to the person's followers, or takes the repost back.
 *
 * @param threadId Mongo _id of the thread.
 * @param reposted True to repost.
 */
export async function setThreadReposted(
  threadId: string,
  reposted: boolean
): Promise<void> {
  await setReaction("reposts", threadId, reposted);
}

/**
 * @brief Saves a thread to the person's private list, or removes it.
 *
 * @param threadId Mongo _id of the thread.
 * @param saved True to save.
 */
export async function setThreadSaved(
  threadId: string,
  saved: boolean
): Promise<void> {
  await setReaction("saves", threadId, saved);
}

/**
 * @brief Changes the text of the person's own thread, within the edit window.
 *
 * Also works out the mentions and topics again. Saving the same text changes nothing.
 *
 * @param threadId Mongo _id of the thread.
 * @param text The new text.
 * @returns An error to show, for example when the edit window has passed.
 */
export async function editThread(
  threadId: string,
  text: string
): Promise<ActionResult> {
  const viewerId = await requireViewerId();
  const thread = await Thread.findOne({
    _id: objectId.parse(threadId),
    author: viewerId,
  });
  if (!thread) return { error: "You can only edit your own threads." };
  if (!isEditable(thread.createdAt)) {
    return {
      error: `Threads can only be edited for ${EDIT_WINDOW_MINUTES} minutes after posting.`,
    };
  }
  const parsed = parseText(text, thread.images.length > 0);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (thread.text !== parsed.data) {
    thread.text = parsed.data;
    thread.mentions = await resolveMentions(parsed.data);
    thread.topics = findTopics(parsed.data);
    thread.editedAt = new Date();
    await thread.save();
    refreshPages();
  }
  return {};
}

/**
 * @brief Deletes the person's own thread and every reply beneath it.
 *
 * @param threadId Mongo _id of the thread.
 * @param leavePage True on the thread's own page. Redirects to the parent
 *   thread, or home.
 * @returns An error to show, or an empty object once deleted.
 */
export async function deleteThread(
  threadId: string,
  leavePage: boolean
): Promise<ActionResult> {
  const viewerId = await requireViewerId();
  const thread = await Thread.findOne({
    _id: objectId.parse(threadId),
    author: viewerId,
  });
  if (!thread) return { error: "You can only delete your own threads." };

  const deletedIds = await deleteThreadTree([thread._id]);
  // Storage cleanup can finish after the person has their answer
  after(() => deletePhotos(deletedIds));
  refreshPages();
  if (leavePage) redirect(thread.parentId ? `/thread/${thread.parentId}` : "/");
  return {};
}
