/**
 * @file ThreadsTab.tsx
 * @brief The Threads tab on profile and community pages.
 */

import { MessageCircle } from "lucide-react";
import { notFound } from "next/navigation";

import { fetchCommunityPosts } from "@/lib/data/community";
import { fetchUserPosts } from "@/lib/data/user";
import { getViewerId } from "@/lib/session";
import ThreadCard from "../cards/ThreadCard";
import EmptyState from "./EmptyState";
import Panel from "./Panel";

/** @brief Whose threads to show. */
export interface ThreadsTabProps {
  /** Clerk id for a user, Mongo _id for a community */
  accountId: string;
  accountType: "User" | "Community";
}

/** @brief Loads and lists the threads of a person or community. */
const ThreadsTab = async ({ accountId, accountType }: ThreadsTabProps) => {
  const viewerId = await getViewerId();
  const result: any =
    accountType === "Community"
      ? await fetchCommunityPosts(accountId)
      : await fetchUserPosts(accountId);
  if (!result) notFound();

  if (result.threads.length === 0) {
    return <EmptyState icon={MessageCircle} title="No threads yet" />;
  }

  return (
    <Panel>
      {result.threads.map((thread: any) => (
        <ThreadCard key={String(thread._id)} thread={thread} viewerId={viewerId} />
      ))}
    </Panel>
  );
};

export default ThreadsTab;
