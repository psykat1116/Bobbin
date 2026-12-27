/**
 * @file LikeButton.tsx
 * @brief The heart below a thread.
 */

"use client";
import Link from "next/link";
import { startTransition, useOptimistic, useState } from "react";
import { Heart } from "lucide-react";

import { setThreadLiked } from "@/lib/actions/thread.actions";
import { cn } from "@/lib/utils";

/** @brief The like as the server knows it. */
interface LikeButtonProps {
  /** Mongo _id of the thread */
  threadId: string;
  /** Whether the viewer likes the thread */
  liked: boolean;
  /** Everyone's likes, including the viewer's */
  count: number;
  /** False for visitors, who get a link to sign in instead */
  canLike: boolean;
  className: string;
}

/**
 * @brief Likes or unlikes a thread.
 *
 * Changes at once. If the server refuses, it rolls back and says "Try again".
 */
const LikeButton = ({
  threadId,
  liked,
  count,
  canLike,
  className,
}: LikeButtonProps) => {
  const [failed, setFailed] = useState(false);
  const [state, setLiked] = useOptimistic(
    { liked, count },
    (current, next: boolean) => ({
      liked: next,
      count: current.count + Number(next) - Number(current.liked),
    })
  );

  const content = (
    <>
      <Heart
        aria-hidden
        className={cn("size-5", state.liked && "fill-like text-like")}
      />
      {state.count > 0 && (
        <span className="text-sm tabular-nums">{state.count}</span>
      )}
    </>
  );

  if (!canLike) {
    // Onboarding sends signed-out visitors to sign in first
    return (
      <Link
        href="/onboarding"
        aria-label={`Sign in to like, ${count} so far`}
        className={className}
      >
        {content}
      </Link>
    );
  }

  /** @brief Asks the server for the opposite of what is shown. */
  const toggle = () =>
    startTransition(async () => {
      const next = !state.liked;
      setLiked(next);
      setFailed(false);
      try {
        await setThreadLiked(threadId, next);
      } catch {
        // The optimistic state rolls back on its own
        startTransition(() => setFailed(true));
      }
    });

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={state.liked}
      aria-label={`Like, ${state.count} so far`}
      className={className}
    >
      {content}
      <span role="status" className="text-sm text-destructive">
        {failed && "Try again"}
      </span>
    </button>
  );
};

export default LikeButton;
