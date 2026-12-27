/**
 * @file page.tsx
 * @brief /saved: the viewer's private reading list.
 */

import type { Metadata } from "next";
import { Bookmark } from "lucide-react";

import EmptyState from "@/Components/shared/EmptyState";
import PageHeader from "@/Components/shared/PageHeader";
import ThreadList from "@/Components/shared/ThreadList";
import { fetchReactedTo } from "@/lib/data/thread";
import { requireOnboardedUser } from "@/lib/session";

/** @brief Page title. */
export const metadata: Metadata = { title: "Saved" };

/** @brief Lists the threads the viewer saved, latest first. */
const SavedPage = async () => {
  const { userInfo } = await requireOnboardedUser();
  const viewerId = String(userInfo._id);
  const threads = await fetchReactedTo("saves", viewerId);
  return (
    <>
      <PageHeader title="Saved" description="Only you can see this list." />
      {threads.length === 0 ? (
        <EmptyState
          icon={Bookmark}
          title="Nothing saved yet"
          description="Choose Save in the menu of a thread to find it here later."
        />
      ) : (
        <ThreadList
          items={threads.map((thread) => ({ thread }))}
          viewerId={viewerId}
        />
      )}
    </>
  );
};

export default SavedPage;
