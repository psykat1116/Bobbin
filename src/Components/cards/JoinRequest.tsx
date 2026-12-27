/**
 * @file JoinRequest.tsx
 * @brief One person waiting to join, as the community's admins see them.
 */

"use client";
import Link from "next/link";
import { useState, useTransition } from "react";

import Avatar from "@/Components/shared/Avatar";
import { Button } from "@/Components/ui/button";
import { answerJoinRequest } from "@/lib/actions/community.actions";

/** @brief Who wants to join what. */
interface JoinRequestProps {
  /** Clerk organization id */
  communityId: string;
  /** `_id` is the Mongo id, `id` the Clerk one */
  person: {
    _id: string;
    id: string;
    name: string;
    username: string;
    image: string;
  };
}

/**
 * @brief Shows a join request with Approve and Decline.
 *
 * Waits for the server, because approving also adds the person in Clerk and
 * that can fail.
 */
const JoinRequest = ({ communityId, person }: JoinRequestProps) => {
  const [error, setError] = useState("");
  const [isAnswering, startAnswer] = useTransition();

  /**
   * @brief Sends the admin's answer and shows an error if there is one.
   *
   * @param accept True to let the person in.
   */
  const answer = (accept: boolean) =>
    startAnswer(async () => {
      setError("");
      const result = await answerJoinRequest(
        communityId,
        person._id,
        accept
      ).catch(() => ({ error: "That didn't work. Try again." }));
      if (result.error) setError(result.error);
    });

  return (
    <div className="px-4 py-4 sm:px-5">
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href={`/profile/${person.id}`}
          className="flex min-w-40 flex-1 items-center gap-4 rounded-xl"
        >
          <Avatar src={person.image} name={person.name} size={48} />
          <span className="min-w-0">
            <span className="block truncate font-semibold">{person.name}</span>
            <span className="block truncate text-sm text-muted">
              @{person.username}
            </span>
          </span>
        </Link>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={isAnswering}
            onClick={() => answer(false)}
            aria-label={`Decline ${person.name}`}
          >
            Decline
          </Button>
          <Button
            type="button"
            disabled={isAnswering}
            onClick={() => answer(true)}
            aria-label={`Approve ${person.name}`}
          >
            Approve
          </Button>
        </div>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
};

export default JoinRequest;
