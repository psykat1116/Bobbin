/**
 * @file loading.tsx
 * @brief Shown while a page loads.
 */

import ThreadListSkeleton from "@/Components/shared/ThreadListSkeleton";

/** @brief Keeps the space of a heading and a list of threads. */
export default function Loading() {
  return (
    <>
      <div className="mx-4 mb-6 h-8 w-32 animate-pulse rounded-lg bg-elevated sm:mx-0" />
      <ThreadListSkeleton />
    </>
  );
}
