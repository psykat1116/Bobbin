/**
 * @file page.tsx
 * @brief /search: find people and threads.
 *
 * Reads `?q=<text>`, `?type=threads` and `?show=<number of threads>`.
 */

import type { Metadata } from "next";
import { MessageCircle, UserSearch } from "lucide-react";

import UserCard from "@/Components/cards/UserCard";
import EmptyState from "@/Components/shared/EmptyState";
import LinkTabs from "@/Components/shared/LinkTabs";
import PageHeader from "@/Components/shared/PageHeader";
import Panel from "@/Components/shared/Panel";
import PopularTopics from "@/Components/shared/PopularTopics";
import SearchBar from "@/Components/shared/SearchBar";
import ThreadList from "@/Components/shared/ThreadList";
import { fetchPopularTopics, searchThreads } from "@/lib/data/thread";
import { fetchUsers } from "@/lib/data/user";
import { parseLimit } from "@/lib/feed";
import { getViewer, requireOnboardedUser } from "@/lib/session";

/** @brief Page title. */
export const metadata: Metadata = { title: "Search" };

/**
 * @brief Lists up to 25 people whose name or username matches.
 *
 * @param props `userId` is the viewer's Clerk id. `query` is empty to browse
 *   everyone.
 */
const PeopleResults = async ({
  userId,
  query,
}: {
  userId: string;
  query: string;
}) => {
  const [viewer, { users }] = await Promise.all([
    getViewer(),
    fetchUsers({ userId, searchString: query, pageSize: 25 }),
  ]);
  if (users.length === 0) {
    return (
      <EmptyState
        icon={UserSearch}
        title={query ? `No one matches "${query}"` : "No one else is here yet"}
        description={query ? "Try a different name or username." : undefined}
      />
    );
  }
  return (
    <Panel>
      {users.map((person) => (
        <UserCard key={person.id} user={person} viewer={viewer} />
      ))}
    </Panel>
  );
};

/**
 * @brief Lists threads that contain every word, or popular topics before
 *   anything is typed.
 */
const ThreadResults = async ({
  viewerId,
  query,
  limit,
}: {
  viewerId: string;
  query: string;
  limit: number;
}) => {
  if (!query) {
    const topics = await fetchPopularTopics(10);
    return topics.length > 0 ? (
      <PopularTopics topics={topics} />
    ) : (
      <EmptyState
        icon={MessageCircle}
        title="Search what people wrote"
        description="Type a word or two."
      />
    );
  }
  const { items, hasMore } = await searchThreads(query, limit);
  return items.length === 0 ? (
    <EmptyState
      icon={MessageCircle}
      title={`No thread matches "${query}"`}
      description="Try fewer or different words."
    />
  ) : (
    <ThreadList
      items={items}
      viewerId={viewerId}
      more={{
        hasMore,
        limit,
        path: "/search",
        params: { type: "threads", q: query },
      }}
    />
  );
};

/** @brief Shows the search field and the results of one tab. */
const SearchPage = async ({ searchParams }: PageProps<"/search">) => {
  const { q, type, show } = await searchParams;
  const { user, userInfo } = await requireOnboardedUser();
  const query = typeof q === "string" ? q.trim() : "";
  const isThreads = type === "threads";
  // Switching tabs keeps the search
  const params = new URLSearchParams(query && { q: query });
  const threadParams = new URLSearchParams({
    type: "threads",
    ...(query && { q: query }),
  });
  return (
    <>
      <PageHeader title="Search" />
      <SearchBar
        action="/search"
        label={isThreads ? "Search threads" : "Search people"}
        defaultValue={query}
        params={isThreads ? { type: "threads" } : undefined}
      />
      <LinkTabs
        label="Search in"
        active={isThreads ? "threads" : "people"}
        tabs={[
          {
            value: "people",
            label: "People",
            href: query ? `/search?${params}` : "/search",
          },
          {
            value: "threads",
            label: "Threads",
            href: `/search?${threadParams}`,
          },
        ]}
      />
      {isThreads ? (
        <ThreadResults
          viewerId={String(userInfo._id)}
          query={query}
          limit={parseLimit(show)}
        />
      ) : (
        <PeopleResults userId={user.id} query={query} />
      )}
    </>
  );
};

export default SearchPage;
