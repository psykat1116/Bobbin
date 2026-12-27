/**
 * @file page.tsx
 * @brief /create: write a new thread, or quote the one in `?quote=<id>`.
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";

import QuotedThread from "@/Components/cards/QuotedThread";
import PostThread from "@/Components/forms/PostThread";
import PageHeader from "@/Components/shared/PageHeader";
import Panel from "@/Components/shared/Panel";
import { fetchThreadById } from "@/lib/data/thread";
import { uploadProblem } from "@/lib/env";
import { requireOnboardedUser } from "@/lib/session";

/** @brief Page title. */
export const metadata: Metadata = { title: "New thread" };

/** @brief Shows the post form, with the quoted thread below the text. */
const CreatePage = async ({ searchParams }: PageProps<"/create">) => {
  const { userInfo } = await requireOnboardedUser();
  const { quote } = await searchParams;
  const quoted =
    typeof quote === "string" && /^[a-f\d]{24}$/i.test(quote)
      ? await fetchThreadById(quote)
      : null;
  if (quote && !quoted) notFound();
  return (
    <>
      <PageHeader title={quoted ? "Quote" : "New thread"} />
      <Panel>
        <PostThread
          name={userInfo.name}
          image={userInfo.image}
          photosEnabled={uploadProblem() === null}
          quotedId={quoted && String(quoted._id)}
        >
          {quoted && <QuotedThread thread={quoted} />}
        </PostThread>
      </Panel>
    </>
  );
};

export default CreatePage;
