/**
 * @file FollowButton.tsx
 * @brief The Follow / Following button.
 */

"use client";
import { startTransition, useOptimistic, useState } from "react";

import { Button } from "@/Components/ui/button";
import { setFollowing } from "@/lib/actions/user.actions";
import { cn } from "@/lib/utils";

/** @brief Who to follow, and how the button looks. */
interface FollowButtonProps {
  /** Mongo _id of the person to follow */
  userId: string;
  /** Their name, for screen readers */
  name: string;
  /** Whether the viewer follows them, according to the server */
  isFollowing: boolean;
  size?: "default" | "sm";
  className?: string;
}

/**
 * @brief Follows or unfollows someone.
 *
 * Changes at once. If the server refuses, it rolls back and says "Try again".
 */
const FollowButton = ({
  userId,
  name,
  isFollowing,
  size = "sm",
  className,
}: FollowButtonProps) => {
  const [failed, setFailed] = useState(false);
  const [following, setOptimistic] = useOptimistic(isFollowing);

  /** @brief Asks the server for the opposite of what is shown. */
  const toggle = () =>
    startTransition(async () => {
      const next = !following;
      setOptimistic(next);
      setFailed(false);
      try {
        await setFollowing(userId, next);
      } catch {
        // The optimistic state rolls back on its own
        startTransition(() => setFailed(true));
      }
    });

  const label = failed ? "Try again" : following ? "Following" : "Follow";
  return (
    <Button
      type="button"
      size={size}
      variant={following ? "outline" : "default"}
      onClick={toggle}
      aria-label={
        following ? `Following ${name}, select to unfollow` : `${label}: ${name}`
      }
      className={cn("min-w-26", className)}
    >
      {label}
    </Button>
  );
};

export default FollowButton;
