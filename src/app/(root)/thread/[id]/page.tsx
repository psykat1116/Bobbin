/**
 * @file page.tsx
 * @brief /thread/[id]: one thread with its replies.
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";

import ThreadCard from "@/Components/cards/ThreadCard";
import Comment from "@/Components/forms/Comment";
import PageHeader from "@/Components/shared/PageHeader";
import Panel from "@/Components/shared/Panel";
import { fetchThreadById } from "@/lib/data/thread";
import { uploadProblem } from "@/lib/env";
import { requireOnboardedUser } from "@/lib/session";

/** @brief Page title. */
export const metadata: Metadata = { title: "Thread" };

/** @brief Shows a thread, a form to reply and the direct replies. */
const ThreadPage = async ({ params }: PageProps<"/thread/[id]">) => {
  const { id } = await params;
  // Anything that is not a Mongo ObjectId cannot be a thread
  if (!/^[a-f\d]{24}$/i.test(id)) notFound();
  const { userInfo } = await requireOnboardedUser();
  const thread = await fetchThreadById(id);
  if (!thread) notFound();
  const viewerId = String(userInfo._id);

  return (
    <>
      <PageHeader title="Thread" />
      <Panel>
        <ThreadCard thread={thread} viewerId={viewerId} featured />
        <Comment
          threadId={id}
          currentUserName={userInfo.name}
          currentUserImg={userInfo.image}
          photosEnabled={uploadProblem() === null}
        />
        {thread.children.map((comment: any) => (
          <ThreadCard key={String(comment._id)} thread={comment} viewerId={viewerId} />
        ))}
      </Panel>
    </>
  );
};

export default ThreadPage;
