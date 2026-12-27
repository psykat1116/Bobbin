/**
 * @file page.tsx
 * @brief /profile/[id]: one person. The id is Clerk's.
 */

import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { AtSign, type LucideIcon, MessageCircle, Repeat2 } from "lucide-react";

import FollowButton from "@/Components/cards/FollowButton";
import AccountTabs from "@/Components/shared/AccountTabs";
import EmptyState from "@/Components/shared/EmptyState";
import ProfileHeader from "@/Components/shared/ProfileHeader";
import ThreadList from "@/Components/shared/ThreadList";
import ThreadsTab from "@/Components/shared/ThreadsTab";
import { Button } from "@/Components/ui/button";
import { profileTabs } from "@/Constant/menu";
import { fetchMentions, fetchReactedTo } from "@/lib/data/thread";
import { countFollowers, fetchUser, fetchUserReplies } from "@/lib/data/user";
import { getViewer } from "@/lib/session";

/** @brief Shows a profile with its threads, replies, reposts and mentions. */
const ProfilePage = async ({ params }: PageProps<"/profile/[id]">) => {
  const { userId } = await auth.protect();
  const { id } = await params;
  const profile = await fetchUser(id);
  if (!profile?.onboarded) {
    if (userId === id) redirect("/onboarding");
    notFound();
  }
  const profileId = String(profile._id);
  const [viewer, followers, replies, reposts, mentions] = await Promise.all([
    getViewer(),
    countFollowers(profileId),
    fetchUserReplies(profileId),
    fetchReactedTo("reposts", profileId),
    fetchMentions(profileId),
  ]);
  /** @brief Lists threads, or says that there are none. */
  const list = (threads: any[], icon: LucideIcon, emptyTitle: string) =>
    threads.length === 0 ? (
      <EmptyState icon={icon} title={emptyTitle} />
    ) : (
      <ThreadList
        items={threads.map((thread) => ({ thread }))}
        viewerId={viewer?.id ?? null}
      />
    );

  return (
    <>
      <ProfileHeader
        name={profile.name}
        username={profile.username}
        image={profile.image}
        bio={profile.bio}
      >
        <p className="mb-5 text-sm text-muted">
          <span className="font-semibold text-foreground">{followers}</span>{" "}
          {followers === 1 ? "follower" : "followers"}
          <span aria-hidden> · </span>
          <span className="font-semibold text-foreground">
            {profile.following.length}
          </span>{" "}
          following
        </p>
        {viewer && viewer.id !== profileId && (
          <FollowButton
            userId={profileId}
            name={profile.name}
            isFollowing={viewer.followingIds.has(profileId)}
            size="default"
            className="w-full"
          />
        )}
        {userId === id && (
          <div className="flex gap-2">
            <Button asChild variant="outline" className="flex-1">
              <Link href="/profile/edit">Edit profile</Link>
            </Button>
            {/* The only way to it on phones */}
            <Button asChild variant="outline" className="flex-1">
              <Link href="/saved">Saved</Link>
            </Button>
          </div>
        )}
      </ProfileHeader>
      <AccountTabs
        tabs={profileTabs}
        counts={{ threads: profile.threads.length, replies: replies.length }}
        panels={{
          threads: <ThreadsTab accountId={profile.id} accountType="User" />,
          replies: list(replies, MessageCircle, "No replies yet"),
          reposts: list(reposts, Repeat2, "No reposts yet"),
          tagged: list(mentions, AtSign, "No mentions yet"),
        }}
      />
    </>
  );
};

export default ProfilePage;
