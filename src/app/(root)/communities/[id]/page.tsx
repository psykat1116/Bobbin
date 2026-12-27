/**
 * @file page.tsx
 * @brief /communities/[id]: one community. The id is Clerk's.
 */

import { notFound } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { UserPlus, Users } from "lucide-react";

import JoinButton from "@/Components/cards/JoinButton";
import JoinRequest from "@/Components/cards/JoinRequest";
import UserCard from "@/Components/cards/UserCard";
import AccountTabs from "@/Components/shared/AccountTabs";
import EmptyState from "@/Components/shared/EmptyState";
import Panel from "@/Components/shared/Panel";
import ProfileHeader from "@/Components/shared/ProfileHeader";
import ThreadsTab from "@/Components/shared/ThreadsTab";
import { communityTabs } from "@/Constant/menu";
import { fetchCommunityDetails, isCommunityAdmin } from "@/lib/data/community";
import { getViewer, syncActiveCommunity } from "@/lib/session";

/**
 * @brief Shows a community with its threads and members.
 *
 * People who aren't members can ask to join. Its admins also see the open
 * requests.
 */
const CommunityPage = async ({ params }: PageProps<"/communities/[id]">) => {
  const { orgId } = await auth.protect();
  const { id } = await params;
  if (id === orgId) await syncActiveCommunity();
  const community = await fetchCommunityDetails(id);
  if (!community) notFound();
  const viewer = await getViewer();
  const isMember = community.members.some(
    (member: any) => String(member._id) === viewer?.id
  );
  const isAdmin = isMember && (await isCommunityAdmin(id));
  // Without people whose profile is gone
  const requests = community.requests.filter(({ user }: any) => user);

  return (
    <>
      <ProfileHeader
        name={community.name}
        username={community.username}
        image={community.image}
        bio={community.bio}
      >
        {viewer && !isMember && (
          <JoinButton
            communityId={community.id}
            requested={requests.some(
              ({ user }: any) => String(user._id) === viewer.id
            )}
          />
        )}
      </ProfileHeader>
      <AccountTabs
        tabs={
          isAdmin
            ? communityTabs
            : communityTabs.filter(({ value }) => value !== "requests")
        }
        counts={{
          threads: community.threads.length,
          members: community.members.length,
          requests: requests.length,
        }}
        panels={{
          threads: (
            <ThreadsTab
              accountId={String(community._id)}
              accountType="Community"
            />
          ),
          members:
            community.members.length === 0 ? (
              <EmptyState icon={Users} title="No members yet" />
            ) : (
              <Panel>
                {community.members.map((member: any) => (
                  <UserCard key={member.id} user={member} viewer={viewer} />
                ))}
              </Panel>
            ),
          requests:
            requests.length === 0 ? (
              <EmptyState
                icon={UserPlus}
                title="No open requests"
                description="People who ask to join show up here."
              />
            ) : (
              <Panel>
                {requests.map(({ user }: any) => (
                  <JoinRequest
                    key={user.id}
                    communityId={community.id}
                    person={{
                      _id: String(user._id),
                      id: user.id,
                      name: user.name,
                      username: user.username,
                      image: user.image,
                    }}
                  />
                ))}
              </Panel>
            ),
        }}
      />
    </>
  );
};

export default CommunityPage;
