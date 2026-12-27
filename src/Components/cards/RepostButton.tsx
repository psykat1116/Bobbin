/**
 * @file RepostButton.tsx
 * @brief The repost button below a thread, with its menu.
 */

"use client";
import Link from "next/link";
import { startTransition, useOptimistic, useState } from "react";
import { PenLine, Repeat2 } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/Components/ui/dropdown-menu";
import { setThreadReposted } from "@/lib/actions/thread.actions";
import { cn } from "@/lib/utils";

/** @brief The repost as the server knows it. */
interface RepostButtonProps {
  /** Mongo _id of the thread */
  threadId: string;
  /** Whether the viewer reposted the thread */
  reposted: boolean;
  /** Everyone's reposts, including the viewer's */
  count: number;
  /** False for visitors, who get a link to sign in instead */
  canRepost: boolean;
  className: string;
}

/**
 * @brief Opens a menu to repost a thread, or to quote it.
 *
 * Reposting changes at once and rolls back if the server refuses. Quoting
 * opens the Create page.
 */
const RepostButton = ({
  threadId,
  reposted,
  count,
  canRepost,
  className,
}: RepostButtonProps) => {
  const [failed, setFailed] = useState(false);
  const [state, setReposted] = useOptimistic(
    { reposted, count },
    (current, next: boolean) => ({
      reposted: next,
      count: current.count + Number(next) - Number(current.reposted),
    })
  );

  const content = (
    <>
      <Repeat2
        aria-hidden
        className={cn("size-5", state.reposted && "text-primary")}
      />
      {state.count > 0 && (
        <span className="text-sm tabular-nums">{state.count}</span>
      )}
    </>
  );

  if (!canRepost) {
    return (
      <Link
        href="/onboarding"
        aria-label={`Sign in to repost, ${count} so far`}
        className={className}
      >
        {content}
      </Link>
    );
  }

  /** @brief Asks the server for the opposite of what is shown. */
  const toggle = () =>
    startTransition(async () => {
      const next = !state.reposted;
      setReposted(next);
      setFailed(false);
      try {
        await setThreadReposted(threadId, next);
      } catch {
        // The optimistic state rolls back on its own
        startTransition(() => setFailed(true));
      }
    });

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Repost, ${state.count} so far${state.reposted ? ", reposted by you" : ""}`}
          className={className}
        >
          {content}
          <span role="status" className="text-sm text-destructive">
            {failed && "Try again"}
          </span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuItem onSelect={toggle}>
          <Repeat2 aria-hidden className="size-4" />
          {state.reposted ? "Remove repost" : "Repost"}
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href={`/create?quote=${threadId}`}>
            <PenLine aria-hidden className="size-4" />
            Quote
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default RepostButton;
