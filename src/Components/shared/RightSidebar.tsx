/**
 * @file RightSidebar.tsx
 * @brief Suggestions next to the page, on wide screens.
 */

import Link from "next/link";
import { auth } from "@clerk/nextjs/server";

import { fetchCommunities } from "@/lib/data/community";
import { fetchPopularTopics } from "@/lib/data/thread";
import { fetchUsers } from "@/lib/data/user";
import { getViewer } from "@/lib/session";
import FollowButton from "../cards/FollowButton";
import Avatar from "./Avatar";
import PopularTopics from "./PopularTopics";

/** @brief A person or community to suggest. */
interface Suggestion {
  _id: unknown;
  id: string;
  name: string;
  username: string;
  image?: string;
}

/**
 * @brief One titled list of suggestions.
 *
 * @param props `basePath` comes before the id in each link. `canFollow` adds
 *   follow buttons.
 */
const SuggestionList = ({
  title,
  basePath,
  items,
  emptyText,
  canFollow = false,
}: {
  title: string;
  basePath: string;
  items: Suggestion[];
  emptyText: string;
  canFollow?: boolean;
}) => (
  <section>
    <h2 className="px-3 text-sm font-semibold text-muted">{title}</h2>
    {items.length === 0 ? (
      <p className="mt-3 px-3 text-sm text-muted">{emptyText}</p>
    ) : (
      <ul className="mt-2">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex items-center gap-2 rounded-xl pr-3 transition-colors hover:bg-surface"
          >
            <Link
              href={`${basePath}/${item.id}`}
              className="flex min-w-0 flex-1 items-center gap-3 rounded-xl py-2 pl-3"
            >
              <Avatar src={item.image} name={item.name} size={36} />
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">
                  {item.name}
                </span>
                <span className="block truncate text-sm text-muted">
                  @{item.username}
                </span>
              </span>
            </Link>
            {canFollow && (
              <FollowButton
                userId={String(item._id)}
                name={item.name}
                isFollowing={false}
                className="min-w-20 px-3"
              />
            )}
          </li>
        ))}
      </ul>
    )}
  </section>
);

/**
 * @brief Suggests topics, communities, and people the viewer doesn't follow yet.
 *
 * An extra: it stays empty for visitors, and when loading fails.
 */
const RightSidebar = async () => {
  const { userId } = await auth();
  if (!userId) return null;

  let viewer, communities, users, topics;
  try {
    viewer = await getViewer();
    [{ communities }, { users }, topics] = await Promise.all([
      fetchCommunities({ pageSize: 4 }),
      fetchUsers({
        userId,
        excludeIds: [...(viewer?.followingIds ?? [])],
        pageSize: 4,
      }),
      fetchPopularTopics(4),
    ]);
  } catch {
    // An extra: the page itself reports the problem
    return null;
  }

  return (
    <aside
      aria-label="Suggestions"
      className="sticky top-16 flex h-[calc(100dvh-4rem)] w-72 shrink-0 flex-col gap-10 overflow-y-auto py-9 max-lg:hidden"
    >
      <PopularTopics topics={topics} />
      <SuggestionList
        title="Suggested communities"
        basePath="/communities"
        items={communities}
        emptyText="No communities yet."
      />
      <SuggestionList
        title="Suggested people"
        basePath="/profile"
        items={users}
        emptyText="No one new to follow right now."
        canFollow={viewer !== null}
      />
    </aside>
  );
};

export default RightSidebar;
