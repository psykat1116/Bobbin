/**
 * @file page.tsx
 * @brief /communities: search and browse communities.
 */

import type { Metadata } from "next";
import { Users } from "lucide-react";

import CommunityCard from "@/Components/cards/CommunityCard";
import EmptyState from "@/Components/shared/EmptyState";
import PageHeader from "@/Components/shared/PageHeader";
import Panel from "@/Components/shared/Panel";
import SearchBar from "@/Components/shared/SearchBar";
import { fetchCommunities } from "@/lib/data/community";
import { requireOnboardedUser, syncActiveCommunity } from "@/lib/session";

/** @brief Page title. */
export const metadata: Metadata = { title: "Communities" };

/** @brief Lists up to 25 communities that match `?q=`. */
const CommunitiesPage = async ({ searchParams }: PageProps<"/communities">) => {
  const { q } = await searchParams;
  const query = typeof q === "string" ? q : "";
  await requireOnboardedUser();
  await syncActiveCommunity();
  const result = await fetchCommunities({
    searchString: query,
    pageNumber: 1,
    pageSize: 25,
  });
  return (
    <>
      <PageHeader title="Communities" />
      <SearchBar
        action="/communities"
        label="Search communities"
        defaultValue={query}
      />
      {result.communities.length === 0 ? (
        <EmptyState
          icon={Users}
          title={
            query ? `No community matches "${query}"` : "No communities yet"
          }
          description={
            query
              ? "Try a different name."
              : "Create one from the account switcher at the top of the page."
          }
        />
      ) : (
        <Panel>
          {result.communities.map((community) => (
            <CommunityCard
              key={community.id}
              id={community.id}
              name={community.name}
              username={community.username}
              imgUrl={community.image}
              bio={community.bio}
              members={community.members}
            />
          ))}
        </Panel>
      )}
    </>
  );
};

export default CommunitiesPage;
