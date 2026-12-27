/**
 * @file user.ts
 * @brief Reads profiles, people and activity from the database.
 */

import "server-only";
import User from "../models/user.model";
import { connectToDB } from "../mongoose";
import { escapeRegex } from "../utils";
import Community from "../models/community.model";
import Thread from "../models/thread.model";
import { QueryFilter, Types } from "mongoose";
import { cardFields } from "./thread";

/** @brief The most entries the activity page shows. */
const ACTIVITY_LIMIT = 50;

/**
 * @brief Finds a profile by Clerk id.
 *
 * @param userId Clerk user id.
 * @returns The user document, or null when there is no profile yet.
 */
export async function fetchUser(userId: string) {
  try {
    await connectToDB();
    return await User.findOne({ id: userId });
    // .populate({
    //   path: 'communities',
    //   model: Community
    // });
  } catch (error: any) {
    throw new Error(`Failed to fetch user: ${error.message}`);
  }
}

/**
 * @brief Loads a person with their own threads, newest first.
 *
 * @param userId Clerk user id.
 * @returns The user document with `threads` ready for ThreadCard, or null.
 */
export async function fetchUserPosts(userId: string) {
  await connectToDB();
  try {
    const threads = await User.findOne({ id: userId }).populate({
      path: "threads",
      model: Thread,
      options: { sort: { createdAt: "desc" } },
      populate: cardFields,
    });
    return threads;
  } catch (error: any) {
    throw new Error(`Failed to fetch user posts: ${error.message}`);
  }
}

/**
 * @brief Loads the replies someone wrote, newest first.
 *
 * @param userId Mongo _id, not the Clerk id.
 * @returns Replies ready for ThreadCard.
 */
export async function fetchUserReplies(userId: string) {
  await connectToDB();
  try {
    return await Thread.find({
      author: userId,
      parentId: { $exists: true, $ne: null },
    })
      .sort({ createdAt: "desc" })
      .populate(cardFields);
  } catch (error: any) {
    throw new Error(`Failed to fetch user replies: ${error.message}`);
  }
}

/**
 * @brief Searches people, newest first.
 *
 * @param options `userId` is the Clerk id of the person searching, who is left
 *   out. `searchString` matches any part of a name or username. `pageNumber`
 *   starts at 1.
 * @returns The people on the page, and whether there are more.
 */
export async function fetchUsers({
  userId,
  excludeIds = [],
  searchString = "",
  pageNumber = 1,
  pageSize = 20,
}: {
  userId: string;
  /** Mongo _ids to leave out */
  excludeIds?: string[];
  searchString?: string;
  pageNumber?: number;
  pageSize?: number;
}) {
  await connectToDB();
  try {
    const skipAmount = (pageNumber - 1) * pageSize;
    const regex = new RegExp(escapeRegex(searchString.trim()), "i");
    const query: QueryFilter<typeof User> = {
      id: { $ne: userId },
      _id: { $nin: excludeIds },
    };
    if (searchString.trim() !== "") {
      query.$or = [
        { username: { $regex: regex } },
        { name: { $regex: regex } },
      ];
    }
    const users = await User.find(query)
      // An _id starts with the time it was created
      .sort({ _id: -1 })
      .skip(skipAmount)
      .limit(pageSize)
      .exec();
    const usersCount = await User.countDocuments(query);
    const isNext = usersCount > skipAmount + users.length;
    return { users, isNext };
  } catch (error: any) {
    throw new Error(`Failed to fetch users: ${error.message}`);
  }
}

/** @brief How many people the mention list offers. */
const SUGGESTIONS = 5;

/**
 * @brief Finds people whose username or name starts with a text, to finish a
 *   mention.
 *
 * @param start What was typed after the "@".
 * @returns Only the username, name and image of each person.
 */
export async function suggestPeople(start: string) {
  await connectToDB();
  const text = escapeRegex(start);
  const people = await User.find(
    {
      onboarded: true,
      $or: [
        { username: { $regex: `^${text.toLowerCase()}` } },
        { name: { $regex: `^${text}`, $options: "i" } },
      ],
    },
    { username: 1, name: 1, image: 1 }
  )
    .sort({ username: 1 })
    .limit(SUGGESTIONS);
  return people.map(({ username, name, image }) => ({ username, name, image }));
}

/**
 * @brief Counts how many people follow someone.
 *
 * @param userId Mongo _id.
 */
export async function countFollowers(userId: string) {
  await connectToDB();
  return User.countDocuments({ "following.user": userId });
}

/** @brief What someone did. */
type ActivityType =
  | "reply"
  | "like"
  | "repost"
  | "quote"
  | "mention"
  | "follow"
  | "join";

/** @brief One line on the activity page. */
export interface ActivityItem {
  /** Unique in the list, for React */
  key: string;
  type: ActivityType;
  /** Who did it */
  actor: { name: string; image: string };
  /** The page to open */
  href: string;
  /** The thread or community it is about */
  text?: string;
  createdAt: Date;
}

/**
 * @brief Describes a thread in one line. Photos without text become "Photo".
 */
const preview = (thread: any): string | undefined =>
  thread.text || (thread.images.length > 0 ? "Photo" : undefined);

/**
 * @brief Collects everything others did that concerns a person.
 *
 * Replies, quotes, mentions, likes, reposts, new followers, and requests to
 * join communities they created. Nothing is stored for this. It is worked out
 * from the data on every visit.
 *
 * @param userId Mongo _id.
 * @returns Newest first, at most {@link ACTIVITY_LIMIT} entries.
 */
export async function getActivity(userId: string): Promise<ActivityItem[]> {
  await connectToDB();
  const person = "id name image";
  const own = await Thread.find({ author: userId }).populate([
    { path: "likes.user", model: User, select: person },
    { path: "reposts.user", model: User, select: person },
  ]);
  const ownIds = own.map((thread) => String(thread._id));

  const [threads, followers, communities] = await Promise.all([
    // Replies to the user, quotes of the user and mentions of the user
    Thread.find({
      author: { $ne: userId },
      $or: [
        { parentId: { $in: ownIds } },
        { quoteOf: { $in: ownIds } },
        { "mentions.user": userId },
      ],
    })
      .sort({ createdAt: "desc" })
      .limit(ACTIVITY_LIMIT)
      .populate({ path: "author", model: User, select: person }),
    User.find(
      { "following.user": userId },
      { id: 1, name: 1, image: 1, "following.$": 1 }
    ),
    Community.find(
      { createdBy: userId, "requests.0": { $exists: true } },
      { id: 1, name: 1, requests: 1 }
    ).populate({ path: "requests.user", model: User, select: person }),
  ]);

  const mine = new Set(ownIds);
  const items: ActivityItem[] = [
    // One entry per thread, even if it replies to and mentions the user
    ...threads
      .filter((thread) => thread.author)
      .map((thread): ActivityItem => {
        const isReply = mine.has(thread.parentId);
        return {
          key: `thread-${thread._id}`,
          type: isReply
            ? "reply"
            : mine.has(String(thread.quoteOf))
              ? "quote"
              : "mention",
          actor: thread.author,
          href: `/thread/${isReply ? thread.parentId : thread._id}`,
          text: preview(thread),
          createdAt: thread.createdAt,
        };
      }),
    ...own.flatMap((thread) =>
      (["like", "repost"] as const).flatMap((type) =>
        thread[`${type}s`]
          .filter(({ user }: any) => user && String(user._id) !== String(userId))
          .map(
            ({ user, createdAt }: any): ActivityItem => ({
              key: `${type}-${thread._id}-${user._id}`,
              type,
              actor: user,
              href: `/thread/${thread._id}`,
              text: preview(thread),
              createdAt,
            })
          )
      )
    ),
    ...followers.map(
      (follower): ActivityItem => ({
        key: `follow-${follower._id}`,
        type: "follow",
        actor: follower,
        href: `/profile/${follower.id}`,
        createdAt: follower.following[0].createdAt,
      })
    ),
    ...communities.flatMap((community) =>
      community.requests
        .filter((request: any) => request.user)
        .map(
          (request: any): ActivityItem => ({
            key: `join-${community._id}-${request.user._id}`,
            type: "join",
            actor: request.user,
            href: `/communities/${community.id}`,
            text: community.name,
            createdAt: request.createdAt,
          })
        )
    ),
  ];
  return items
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, ACTIVITY_LIMIT);
}

/**
 * @brief Counts the activity a person hasn't seen yet.
 *
 * Counts what {@link getActivity} lists, without loading it, because every open
 * page asks for this number regularly.
 *
 * @param userId Mongo _id.
 */
export async function countUnread(userId: string): Promise<number> {
  await connectToDB();
  // Aggregations, unlike queries, don't convert ids by themselves
  const _id = new Types.ObjectId(userId);
  const [user, ownIds] = await Promise.all([
    User.findById(_id, { activitySeenAt: 1 }),
    Thread.distinct("_id", { author: _id }),
  ]);
  const isNew = { $gt: user?.activitySeenAt ?? new Date(0) };
  const byOthers = { $elemMatch: { user: { $ne: _id }, createdAt: isNew } };
  const countNew = (list: string) => ({
    $size: {
      $filter: {
        input: { $ifNull: [`$${list}`, []] },
        cond: {
          $and: [
            { $ne: ["$$this.user", _id] },
            { $gt: ["$$this.createdAt", isNew.$gt] },
          ],
        },
      },
    },
  });

  const [threads, followers, [reactions], [joins]] = await Promise.all([
    Thread.countDocuments({
      author: { $ne: _id },
      createdAt: isNew,
      $or: [
        { parentId: { $in: ownIds.map(String) } },
        { quoteOf: { $in: ownIds } },
        { "mentions.user": _id },
      ],
    }),
    User.countDocuments({
      following: { $elemMatch: { user: _id, createdAt: isNew } },
    }),
    Thread.aggregate([
      { $match: { author: _id, $or: [{ likes: byOthers }, { reposts: byOthers }] } },
      {
        $group: {
          _id: null,
          count: { $sum: { $add: [countNew("likes"), countNew("reposts")] } },
        },
      },
    ]),
    Community.aggregate([
      { $match: { createdBy: _id, "requests.createdAt": isNew } },
      { $group: { _id: null, count: { $sum: countNew("requests") } } },
    ]),
  ]);
  return threads + followers + (reactions?.count ?? 0) + (joins?.count ?? 0);
}
