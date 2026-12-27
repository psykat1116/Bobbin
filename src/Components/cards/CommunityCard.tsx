/**
 * @file CommunityCard.tsx
 * @brief A community in a list.
 */

import Link from "next/link";

import Avatar from "@/Components/shared/Avatar";

/** @brief What the card shows. */
interface Props {
  /** Clerk organization id */
  id: string;
  name: string;
  username: string;
  imgUrl: string;
  bio: string;
  members: { name: string; image: string }[];
}

/**
 * @brief Links to a community and shows its name, description and first
 *   members.
 */
const CommunityCard = ({ id, name, username, imgUrl, bio, members }: Props) => (
  <Link
    href={`/communities/${id}`}
    className="flex gap-4 px-4 py-5 transition-colors hover:bg-elevated focus-visible:-outline-offset-2 sm:px-5"
  >
    <Avatar src={imgUrl} name={name} size={48} className="rounded-xl" />
    <span className="min-w-0 flex-1">
      <span className="block truncate font-semibold">{name}</span>
      <span className="block truncate text-sm text-muted">@{username}</span>
      {bio && <span className="mt-2 line-clamp-2 text-sm">{bio}</span>}
      <span className="mt-3 flex items-center gap-2 text-sm text-muted">
        {members.length > 0 && (
          <span className="flex -space-x-2">
            {members.slice(0, 3).map((member, index) => (
              <Avatar
                key={index}
                src={member.image}
                name={member.name}
                size={24}
                className="ring-2 ring-surface"
              />
            ))}
          </span>
        )}
        {members.length} {members.length === 1 ? "member" : "members"}
      </span>
    </span>
  </Link>
);

export default CommunityCard;
