/**
 * @file thread.ts
 * @brief Reads threads and feeds, and deletes whole conversations.
 */

import "server-only";
import { Types, type PipelineStage } from "mongoose";

import { connectToDB } from "../mongoose";
import Thread from "../models/thread.model";
import Community from "../models/community.model";
import User from "../models/user.model";
import { escapeRegex } from "../utils";

/** @brief Loads the author of a thread, with only what a card shows. */
const author = { path: "author", model: User, select: "id name image" };

/**
 * @brief Loads everything a ThreadCard shows besides the thread itself. Pass
 *   it to `populate`.
 */
export const cardFields = [
  author,
  { path: "community", model: Community, select: "id name image" },
  { path: "mentions.user", model: User, select: "id" },
  {
    path: "quoteOf",
    model: Thread,
    select: "text images author",
    populate: author,
  },
];

/** @brief Matches threads that aren't replies. */
const topLevel = { parentId: { $in: [null, undefined] } };
/**
 * @brief Newest first. The _id settles ties, so the order never changes
 *   between visits.
 */
const newestFirst = { createdAt: -1, _id: -1 } as const;

/** @brief One entry in a feed. */
export interface FeedItem {
  thread: any;
  /** Set when the thread is in the feed because someone reposted it. */
  repostedBy?: { id: string; name: string };
}

/**
 * @brief Loads the newest threads that match a filter.
 *
 * @param filter A Mongo filter.
 * @param limit How many threads to load.
 * @returns The threads, and whether there are older ones.
 */
async function fetchNewest(filter: object, limit: number) {
  await connectToDB();
  // One more than needed tells whether there are older ones
  const threads = await Thread.find(filter)
    .sort(newestFirst)
    .limit(limit + 1)
    .populate(cardFields);
  return {
    items: threads.slice(0, limit).map((thread): FeedItem => ({ thread })),
    hasMore: threads.length > limit,
  };
}

/**
 * @brief Loads the For you feed: everyone's newest threads.
 *
 * @param limit How many threads to load.
 * @returns The threads, and whether there are older ones.
 */
export const fetchLatest = (limit: number) => fetchNewest(topLevel, limit);

/**
 * @brief Loads the newest threads and replies about a topic.
 *
 * @param topic Normalized name, without the "#".
 * @param limit How many threads to load.
 * @returns The threads, and whether there are older ones.
 */
export const fetchTopic = (topic: string, limit: number) =>
  fetchNewest({ topics: topic }, limit);

/** @brief The most words a search looks for. */
const MAX_WORDS = 10;

/**
 * @brief Searches threads and replies, newest first.
 *
 * @param search What was typed. Every word has to be in the text, in any
 *   order. Parts of words match too.
 * @param limit How many threads to load.
 * @returns The threads, and whether there are older ones.
 */
export function searchThreads(search: string, limit: number) {
  const words = search.trim().split(/\s+/).slice(0, MAX_WORDS);
  return fetchNewest(
    {
      $and: words.map((word) => ({
        text: { $regex: escapeRegex(word), $options: "i" },
      })),
    },
    limit
  );
}

/** @brief A topic and how many different people used it lately. */
export interface PopularTopic {
  name: string;
  people: number;
}

/** @brief How far back popular topics look, in milliseconds. */
const POPULAR_WINDOW_MS = 7 * 24 * 60 * 60_000;

/**
 * @brief Finds the topics most people used in the last seven days.
 *
 * Counts people instead of threads, so nobody can push a topic alone.
 *
 * @param limit How many topics to return.
 */
export async function fetchPopularTopics(
  limit: number
): Promise<PopularTopic[]> {
  await connectToDB();
  return Thread.aggregate([
    {
      $match: {
        createdAt: { $gt: new Date(Date.now() - POPULAR_WINDOW_MS) },
        "topics.0": { $exists: true },
      },
    },
    { $unwind: "$topics" },
    {
      $group: {
        _id: "$topics",
        authors: { $addToSet: "$author" },
        latest: { $max: "$createdAt" },
      },
    },
    { $project: { _id: 0, name: "$_id", people: { $size: "$authors" }, latest: 1 } },
    { $sort: { people: -1, latest: -1 } },
    { $limit: limit },
    { $project: { latest: 0 } },
  ]);
}

/**
 * @brief Loads the Following feed: what these people posted or reposted,
 *   latest first.
 *
 * Each thread shows once. A repost moves it to the time of the latest repost.
 *
 * @param userIds Mongo _ids of the people followed.
 * @param limit How many threads to load.
 * @returns The threads, and whether there are older ones.
 */
export async function fetchFollowing(userIds: string[], limit: number) {
  await connectToDB();
  // Aggregations, unlike queries, don't convert ids by themselves
  const peopleIds = userIds.map((id) => new Types.ObjectId(id));
  const repostsByThem: PipelineStage[] = [
    { $match: { "reposts.user": { $in: peopleIds } } },
    { $project: { reposts: 1 } },
    { $unwind: "$reposts" },
    { $match: { "reposts.user": { $in: peopleIds } } },
    { $sort: { "reposts.createdAt": -1 } },
    {
      $group: {
        _id: "$_id",
        at: { $first: "$reposts.createdAt" },
        by: { $first: "$reposts.user" },
      },
    },
    { $sort: { at: -1, _id: -1 } },
    { $limit: limit + 1 },
  ];
  const [posted, reposted] = await Promise.all([
    Thread.find(
      { ...topLevel, author: { $in: peopleIds } },
      { createdAt: 1 }
    )
      .sort(newestFirst)
      .limit(limit + 1),
    Thread.aggregate(repostsByThem),
  ]);

  const entries = new Map<string, { at: Date; by?: Types.ObjectId }>();
  for (const { _id, createdAt } of posted) {
    entries.set(String(_id), { at: createdAt });
  }
  // A repost is always later than the thread, so it decides the position
  for (const { _id, at, by } of reposted) entries.set(String(_id), { at, by });
  const latest = [...entries].sort(
    ([, a], [, b]) => b.at.getTime() - a.at.getTime()
  );
  const shown = latest.slice(0, limit);

  const [threads, reposters] = await Promise.all([
    Thread.find({ _id: { $in: shown.map(([id]) => id) } }).populate(cardFields),
    User.find(
      { _id: { $in: shown.flatMap(([, { by }]) => by ?? []) } },
      { id: 1, name: 1 }
    ),
  ]);
  const threadById = new Map(threads.map((t) => [String(t._id), t]));
  const personById = new Map(reposters.map((p) => [String(p._id), p]));
  return {
    items: shown.flatMap(([id, { by }]): FeedItem[] => {
      const thread = threadById.get(id);
      // Deleted between the two queries
      if (!thread) return [];
      return [{ thread, repostedBy: by && personById.get(String(by)) }];
    }),
    hasMore: latest.length > limit,
  };
}

/**
 * @brief Loads the threads someone reposted or saved, latest first.
 *
 * @param list Which of the two.
 * @param userId Mongo _id.
 */
export async function fetchReactedTo(
  list: "reposts" | "saves",
  userId: string
) {
  await connectToDB();
  const threads = await Thread.find({ [`${list}.user`]: userId }).populate(
    cardFields
  );
  const reactedAt = (thread: any) =>
    thread[list]
      .find((entry: any) => String(entry.user) === userId)
      .createdAt.getTime();
  return threads.sort((a, b) => reactedAt(b) - reactedAt(a));
}

/** @brief The most threads the Tagged tab shows. */
const TAGGED_LIMIT = 50;

/**
 * @brief Loads threads and replies that mention someone, newest first.
 *
 * @param userId Mongo _id.
 */
export async function fetchMentions(userId: string) {
  await connectToDB();
  return Thread.find({ "mentions.user": userId })
    .sort(newestFirst)
    .limit(TAGGED_LIMIT)
    .populate(cardFields);
}

/**
 * @brief Loads a thread with its direct replies.
 *
 * @param id Mongo _id. Has to be checked before, because Mongoose throws on
 *   anything else.
 * @returns The thread ready for ThreadCard, or null when it doesn't exist.
 */
export async function fetchThreadById(id: string) {
  await connectToDB();
  return Thread.findById(id).populate([
    ...cardFields,
    { path: "children", model: Thread, populate: cardFields },
  ]);
}

/**
 * @brief Deletes threads and every reply beneath them, at any depth.
 *
 * Also removes references to them from people, communities and parent threads.
 * Photos are left to {@link deletePhotos}.
 *
 * @param rootIds Mongo _ids of the threads to delete.
 * @returns The ids of all deleted threads, including replies.
 */
export async function deleteThreadTree(rootIds: Types.ObjectId[]) {
  await connectToDB();
  const ids = [...rootIds];
  let level = rootIds.map(String);
  while (level.length > 0) {
    const replies = await Thread.find({ parentId: { $in: level } }, { _id: 1 });
    ids.push(...replies.map((reply) => reply._id));
    level = replies.map((reply) => String(reply._id));
  }

  // Unlink first: if this stops halfway, nothing points at a missing thread
  await Promise.all([
    User.updateMany(
      { threads: { $in: ids } },
      { $pull: { threads: { $in: ids } } }
    ),
    Community.updateMany(
      { threads: { $in: ids } },
      { $pull: { threads: { $in: ids } } }
    ),
    Thread.updateMany(
      { children: { $in: rootIds } },
      { $pull: { children: { $in: rootIds } } }
    ),
  ]);
  await Thread.deleteMany({ _id: { $in: ids } });
  return ids;
}
