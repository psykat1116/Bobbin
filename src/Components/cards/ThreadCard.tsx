/**
 * @file ThreadCard.tsx
 * @brief A thread, as shown in every list and on its own page.
 */

import Link from "next/link";
import { MessageCircle, Repeat2 } from "lucide-react";

import Avatar from "@/Components/shared/Avatar";
import type { Photo } from "@/lib/photos";
import { cn, formatRelativeTime, isEditable } from "@/lib/utils";
import LikeButton from "./LikeButton";
import QuotedThread, { type QuotedThreadView } from "./QuotedThread";
import RepostButton from "./RepostButton";
import ShareButton from "./ShareButton";
import ThreadMenu from "./ThreadMenu";
import ThreadPhotos from "./ThreadPhotos";
import ThreadText, { type Mention } from "./ThreadText";

/**
 * @brief The parts of a populated Thread document the card shows.
 *
 * Queries load them with `cardFields` from lib/data/thread.ts.
 */
export interface ThreadView {
  _id: unknown;
  text: string;
  images: Photo[];
  author: { _id: unknown; id: string; name: string; image: string };
  community?: { id: string; name: string } | null;
  createdAt: string | Date;
  editedAt?: string | Date;
  children: unknown[];
  likes: { user: unknown }[];
  reposts: { user: unknown }[];
  saves: { user: unknown }[];
  mentions: Mention[];
  topics: string[];
  /** Undefined when nothing is quoted, null when the quote was deleted. */
  quoteOf?: QuotedThreadView | null;
}

/** @brief The thread and who is looking at it. */
interface ThreadCardProps {
  thread: ThreadView;
  /** Mongo _id of the person looking, or null when signed out. */
  viewerId: string | null;
  /** The thread a page is about, set larger than the threads in a list. */
  featured?: boolean;
  /** Why the thread is in the Following feed, if not for its author. */
  repostedBy?: { id: string; name: string };
}

/** @brief Look shared by the buttons below a thread. */
const actionClass =
  "inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-2.5 text-muted transition-colors duration-200 hover:bg-elevated hover:text-foreground";

/**
 * @brief Shows a thread with its author, photos, quote and buttons.
 *
 * Signed-in people get a menu to save it. The author can also edit or delete it
 * there.
 */
const ThreadCard = ({
  thread,
  viewerId,
  featured,
  repostedBy,
}: ThreadCardProps) => {
  const id = String(thread._id);
  const { author, community, likes, reposts, children: replies } = thread;
  // Plain objects: Mongoose subdocuments can't be passed to the client
  const images = thread.images.map(({ url, width, height }) => ({
    url,
    width,
    height,
  }));
  const created = new Date(thread.createdAt);
  return (
    <article className="flex flex-wrap gap-x-3 px-4 pt-4 pb-2 sm:px-5">
      {repostedBy && (
        <Link
          href={`/profile/${repostedBy.id}`}
          className="mb-2 flex w-full items-center gap-2 pl-6 text-sm font-medium text-muted hover:underline"
        >
          <Repeat2 aria-hidden className="size-4 shrink-0" />
          <span className="truncate">{repostedBy.name} reposted</span>
        </Link>
      )}
      <Link
        href={`/profile/${author.id}`}
        aria-label={`${author.name}'s profile`}
        className="h-fit rounded-full"
      >
        <Avatar src={author.image} name={author.name} />
      </Link>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 truncate text-sm">
            <Link
              href={`/profile/${author.id}`}
              className="text-base font-semibold hover:underline"
            >
              {author.name}
            </Link>
            {community && (
              <span className="text-muted">
                {" in "}
                <Link
                  href={`/communities/${community.id}`}
                  className="font-medium text-primary hover:underline"
                >
                  {community.name}
                </Link>
              </span>
            )}
          </p>
          <div className="flex shrink-0 items-center gap-1 text-sm text-muted">
            {thread.editedAt && <span>Edited ·</span>}
            <time dateTime={created.toISOString()} title={created.toUTCString()}>
              {formatRelativeTime(created)}
            </time>
            {viewerId && (
              <ThreadMenu
                threadId={id}
                saved={thread.saves.some(({ user }) => String(user) === viewerId)}
                own={
                  viewerId === String(author._id)
                    ? {
                        content: thread.text,
                        hasPhotos: images.length > 0,
                        canEdit: isEditable(created),
                        hasReplies: replies.length > 0,
                        leaveOnDelete: featured,
                      }
                    : undefined
                }
              />
            )}
          </div>
        </div>

        {thread.text && (
          <p
            className={cn(
              "mt-1 whitespace-pre-line wrap-anywhere",
              featured ? "text-lg leading-relaxed" : "leading-normal"
            )}
          >
            <ThreadText text={thread.text} mentions={thread.mentions} topics={thread.topics} />
          </p>
        )}
        {images.length > 0 && (
          <ThreadPhotos photos={images} authorName={author.name} />
        )}
        {thread.quoteOf !== undefined && (
          <QuotedThread thread={thread.quoteOf} />
        )}

        <div className="mt-1 -ml-2.5 flex items-center">
          <LikeButton
            threadId={id}
            liked={likes.some((like) => String(like.user) === viewerId)}
            count={likes.length}
            canLike={viewerId !== null}
            className={actionClass}
          />
          <Link
            href={`/thread/${id}`}
            aria-label={`Reply, ${replies.length} so far`}
            className={actionClass}
          >
            <MessageCircle aria-hidden className="size-5" />
            {replies.length > 0 && (
              <span className="text-sm tabular-nums">{replies.length}</span>
            )}
          </Link>
          <RepostButton
            threadId={id}
            reposted={reposts.some((repost) => String(repost.user) === viewerId)}
            count={reposts.length}
            canRepost={viewerId !== null}
            className={actionClass}
          />
          <ShareButton path={`/thread/${id}`} className={actionClass} />
        </div>
      </div>
    </article>
  );
};

export default ThreadCard;
