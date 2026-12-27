/**
 * @file UserCard.tsx
 * @brief A person in a list.
 */

import Link from "next/link";

import Avatar from "@/Components/shared/Avatar";
import type { Viewer } from "@/lib/session";
import FollowButton from "./FollowButton";

/** @brief The person, and who is looking at them. */
interface UserCardProps {
  user: {
    _id: unknown;
    id: string;
    name: string;
    username: string;
    image?: string;
    bio?: string;
  };
  /** Null for people who can't follow anyone yet */
  viewer: Viewer | null;
}

/**
 * @brief Links to a profile, with a follow button unless it is the viewer's
 *   own.
 */
const UserCard = ({ user, viewer }: UserCardProps) => {
  const userId = String(user._id);
  return (
    <div className="flex items-center gap-3 pr-4 transition-colors hover:bg-elevated sm:pr-5">
      <Link
        href={`/profile/${user.id}`}
        className="flex min-w-0 flex-1 items-center gap-4 py-4 pl-4 focus-visible:-outline-offset-2 sm:pl-5"
      >
        <Avatar src={user.image} name={user.name} size={48} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{user.name}</span>
          <span className="block truncate text-sm text-muted">
            @{user.username}
          </span>
          {user.bio && (
            <span className="mt-1 line-clamp-1 text-sm">{user.bio}</span>
          )}
        </span>
      </Link>
      {viewer && viewer.id !== userId && (
        <FollowButton
          userId={userId}
          name={user.name}
          isFollowing={viewer.followingIds.has(userId)}
        />
      )}
    </div>
  );
};

export default UserCard;
