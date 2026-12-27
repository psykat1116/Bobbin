/**
 * @file page.tsx
 * @brief /activity: what others did that concerns the viewer.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { Heart } from "lucide-react";

import Avatar from "@/Components/shared/Avatar";
import EmptyState from "@/Components/shared/EmptyState";
import PageHeader from "@/Components/shared/PageHeader";
import Panel from "@/Components/shared/Panel";
import { MarkActivitySeen } from "@/Components/shared/UnreadActivity";
import { getActivity } from "@/lib/data/user";
import { requireOnboardedUser } from "@/lib/session";
import { cn, formatRelativeTime } from "@/lib/utils";

/** @brief Page title. */
export const metadata: Metadata = { title: "Activity" };

/** @brief What follows the person's name, by type of activity. */
const activityText = {
  reply: " replied to you",
  like: " liked your thread",
  repost: " reposted your thread",
  quote: " quoted your thread",
  mention: " mentioned you",
  follow: " followed you",
  join: " asked to join",
};

/**
 * @brief Lists replies, likes, reposts, quotes, mentions, new followers and
 *   join requests, newest first.
 */
const ActivityPage = async () => {
  const { userInfo } = await requireOnboardedUser();
  // Before loading, so nothing that happens meanwhile is marked as read
  const openedAt = new Date().toISOString();
  const activity = await getActivity(userInfo._id);
  const seenAt = userInfo.activitySeenAt ?? new Date(0);
  return (
    <>
      <PageHeader title="Activity" />
      <MarkActivitySeen until={openedAt} />
      {activity.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="No activity yet"
          description="New followers, replies, mentions and likes show up here."
        />
      ) : (
        <Panel>
          {activity.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              className="flex gap-3 px-4 py-4 transition-colors hover:bg-elevated focus-visible:-outline-offset-2 sm:px-5"
            >
              <Avatar src={item.actor.image} name={item.actor.name} />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 wrap-anywhere">
                    <span className="font-semibold">{item.actor.name}</span>
                    <span className="text-muted">
                      {activityText[item.type]}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2 text-sm text-muted">
                    {formatRelativeTime(item.createdAt)}
                    {item.createdAt > seenAt && (
                      <span className="size-2 rounded-full bg-primary">
                        <span className="sr-only">New</span>
                      </span>
                    )}
                  </span>
                </span>
                {item.text && (
                  <span
                    className={cn(
                      "mt-1 line-clamp-2 wrap-anywhere",
                      // The user's own words, not something new to read
                      ["like", "repost"].includes(item.type) && "text-muted"
                    )}
                  >
                    {item.text}
                  </span>
                )}
              </span>
            </Link>
          ))}
        </Panel>
      )}
    </>
  );
};

export default ActivityPage;
