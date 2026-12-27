/**
 * @file page.tsx
 * @brief /: the home feed, or the welcome page for visitors.
 *
 * Reads `?feed=following` and `?show=<number of threads>`.
 */

import { Suspense } from "react";
import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { MessageCircle, UserPlus } from "lucide-react";

import EmptyState from "@/Components/shared/EmptyState";
import HeroBanner from "@/Components/shared/HeroBanner";
import LinkTabs from "@/Components/shared/LinkTabs";
import ThreadList from "@/Components/shared/ThreadList";
import ThreadListSkeleton from "@/Components/shared/ThreadListSkeleton";
import { Button } from "@/Components/ui/button";
import { fetchFollowing, fetchLatest } from "@/lib/data/thread";
import { parseLimit } from "@/lib/feed";
import { getViewer } from "@/lib/session";

/** @brief The two feeds. */
type Feed = "for-you" | "following";

/** @brief The tabs in display order. */
const tabs: { value: Feed; label: string; href: string }[] = [
  { value: "for-you", label: "For you", href: "/" },
  { value: "following", label: "Following", href: "/?feed=following" },
];

/**
 * @brief Loads and lists one of the two feeds.
 *
 * @param props `limit` is how many threads to show.
 */
const ThreadFeed = async ({ feed, limit }: { feed: Feed; limit: number }) => {
  const viewer = await getViewer();
  const { items, hasMore } =
    feed === "following"
      ? await fetchFollowing([...(viewer?.followingIds ?? [])], limit)
      : await fetchLatest(limit);

  if (items.length === 0) {
    if (feed === "following") {
      return (
        <EmptyState
          icon={UserPlus}
          title={
            viewer?.followingIds.size
              ? "Nothing here yet"
              : "You're not following anyone yet"
          }
          description={
            viewer?.followingIds.size
              ? "The people you follow haven't posted."
              : "Follow people to see their threads here."
          }
        >
          <Button asChild>
            <Link href="/search">Find people</Link>
          </Button>
        </EmptyState>
      );
    }
    return (
      <EmptyState
        icon={MessageCircle}
        title="No threads yet"
        description="Be the first to post one."
      >
        <Button asChild>
          <Link href="/create">Start a thread</Link>
        </Button>
      </EmptyState>
    );
  }

  return (
    <ThreadList
      items={items}
      viewerId={viewer?.id ?? null}
      more={{
        hasMore,
        limit,
        path: "/",
        params: feed === "following" ? { feed } : undefined,
      }}
    />
  );
};

/**
 * @brief Shows the feed tabs, or a welcome banner to visitors, and then the
 *   feed.
 */
const HomePage = async ({ searchParams }: PageProps<"/">) => {
  const [{ userId }, params] = await Promise.all([auth(), searchParams]);
  const feed: Feed =
    userId && params.feed === "following" ? "following" : "for-you";
  const limit = parseLimit(params.show);

  return (
    <>
      {userId ? (
        <>
          <h1 className="sr-only">Home</h1>
          <LinkTabs label="Feed" tabs={tabs} active={feed} />
        </>
      ) : (
        <>
          <HeroBanner />
          <h2 className="mb-4 px-4 text-xl font-bold tracking-tight sm:px-0">
            Latest threads
          </h2>
        </>
      )}
      <Suspense key={feed} fallback={<ThreadListSkeleton />}>
        <ThreadFeed feed={feed} limit={limit} />
      </Suspense>
    </>
  );
};

export default HomePage;
