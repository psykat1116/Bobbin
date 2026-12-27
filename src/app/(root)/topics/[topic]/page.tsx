/**
 * @file page.tsx
 * @brief /topics/[topic]: what people write about one topic.
 *
 * Public, like the home feed. Reads `?show=<number of threads>`.
 */

import type { Metadata } from "next";
import { Hash } from "lucide-react";
import { notFound } from "next/navigation";

import EmptyState from "@/Components/shared/EmptyState";
import PageHeader from "@/Components/shared/PageHeader";
import ThreadList from "@/Components/shared/ThreadList";
import { fetchTopic } from "@/lib/data/thread";
import { parseLimit } from "@/lib/feed";
import { getViewerId } from "@/lib/session";
import { topicFromPath, topicPath } from "@/lib/topics";

/** @brief Puts the topic into the page title and link previews. */
export async function generateMetadata({
  params,
}: PageProps<"/topics/[topic]">): Promise<Metadata> {
  const topic = topicFromPath((await params).topic);
  if (!topic) return { title: "Page not found" };
  return {
    title: `#${topic}`,
    description: `See what people on Bobbin are saying about #${topic}.`,
    // The same page for "#Maps" and "#maps"
    alternates: { canonical: topicPath(topic) },
  };
}

/** @brief Lists threads and replies about a topic, newest first. */
const TopicPage = async ({
  params,
  searchParams,
}: PageProps<"/topics/[topic]">) => {
  const topic = topicFromPath((await params).topic);
  if (!topic) notFound();
  const limit = parseLimit((await searchParams).show);
  const [viewerId, { items, hasMore }] = await Promise.all([
    getViewerId(),
    fetchTopic(topic, limit),
  ]);
  return (
    <>
      <PageHeader title={`#${topic}`} />
      {items.length === 0 ? (
        <EmptyState
          icon={Hash}
          title="No threads about this yet"
          description={`Write #${topic} in a thread to start.`}
        />
      ) : (
        <ThreadList
          items={items}
          viewerId={viewerId}
          more={{ hasMore, limit, path: topicPath(topic) }}
        />
      )}
    </>
  );
};

export default TopicPage;
