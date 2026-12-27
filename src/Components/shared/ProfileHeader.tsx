/**
 * @file ProfileHeader.tsx
 * @brief The top of profile and community pages.
 */

import Avatar from "./Avatar";

/** @brief Who or what the page is about. */
export interface ProfileHeaderProps {
  name: string;
  username: string;
  image: string;
  bio: string;
  /** Counts and buttons below the description */
  children?: React.ReactNode;
}

/** @brief Shows the name, username, picture and description. */
const ProfileHeader = ({
  name,
  username,
  image,
  bio,
  children,
}: ProfileHeaderProps) => (
  <header className="px-4 sm:px-0">
    <div className="flex items-center justify-between gap-6">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight wrap-anywhere">
          {name}
        </h1>
        <p className="mt-0.5 text-muted wrap-anywhere">@{username}</p>
      </div>
      <Avatar src={image} name={name} size={84} />
    </div>
    {bio && (
      <p className="mt-5 max-w-prose leading-relaxed whitespace-pre-line wrap-anywhere">
        {bio}
      </p>
    )}
    {children && <div className="mt-5">{children}</div>}
  </header>
);

export default ProfileHeader;
