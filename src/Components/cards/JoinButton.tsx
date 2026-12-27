/**
 * @file JoinButton.tsx
 * @brief The button for asking to join a community.
 */

"use client";
import { startTransition, useOptimistic, useState } from "react";

import { Button } from "@/Components/ui/button";
import { setJoinRequested } from "@/lib/actions/community.actions";

/** @brief The community, and where the viewer stands. */
interface JoinButtonProps {
  /** Clerk organization id */
  communityId: string;
  /** Whether the viewer has already asked */
  requested: boolean;
}

/**
 * @brief Asks to join a community, or takes the request back.
 *
 * Changes at once, and rolls back if the server refuses. Meant for people who
 * aren't members yet.
 */
const JoinButton = ({ communityId, requested }: JoinButtonProps) => {
  const [failed, setFailed] = useState(false);
  const [isRequested, setRequested] = useOptimistic(requested);

  /** @brief Asks the server for the opposite of what is shown. */
  const toggle = () =>
    startTransition(async () => {
      const next = !isRequested;
      setRequested(next);
      setFailed(false);
      try {
        await setJoinRequested(communityId, next);
      } catch {
        // The optimistic state rolls back on its own
        startTransition(() => setFailed(true));
      }
    });

  return (
    <>
      <Button
        type="button"
        variant={isRequested ? "outline" : "default"}
        onClick={toggle}
        className="w-full"
      >
        {isRequested ? "Cancel request" : "Request to join"}
      </Button>
      <p role="status" className="mt-2 text-center text-sm text-muted">
        {failed
          ? "That didn't work. Try again."
          : isRequested && "An admin will review your request."}
      </p>
    </>
  );
};

export default JoinButton;
