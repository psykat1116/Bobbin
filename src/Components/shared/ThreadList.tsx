/**
 * @file ThreadList.tsx
 * @brief A list of threads that can grow while scrolling.
 */

import ThreadCard from "../cards/ThreadCard";
import type { FeedItem } from "@/lib/data/thread";
import { MAX_THREADS, PAGE_SIZE } from "@/lib/feed";
import LoadMore from "./LoadMore";
import Panel from "./Panel";

/** @brief The threads, and how to load more. */
interface ThreadListProps {
  items: FeedItem[];
  /** Mongo _id of the person looking, or null when signed out */
  viewerId: string | null;
  /** Leave out for lists that are always complete */
  more?: {
    hasMore: boolean;
    /** How many threads were asked for */
    limit: number;
    path: string;
    /** What else belongs in the address, such as the search */
    params?: Record<string, string>;
  };
}

/** @brief Lists threads, and loads a longer list when the end comes near. */
const ThreadList = ({ items, viewerId, more }: ThreadListProps) => (
  <>
    <Panel>
      {items.map(({ thread, repostedBy }) => (
        <ThreadCard
          key={String(thread._id)}
          thread={thread}
          repostedBy={repostedBy}
          viewerId={viewerId}
        />
      ))}
    </Panel>
    {more?.hasMore && more.limit < MAX_THREADS && (
      <LoadMore
        href={`${more.path}?${new URLSearchParams({
          ...more.params,
          show: String(more.limit + PAGE_SIZE),
        })}`}
      />
    )}
  </>
);

export default ThreadList;
