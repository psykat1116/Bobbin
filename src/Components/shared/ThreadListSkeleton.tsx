/**
 * @file ThreadListSkeleton.tsx
 * @brief Placeholder for a list of threads.
 */

import Panel from "./Panel";

/** @brief Keeps the space of a list while it loads. */
const ThreadListSkeleton = () => (
  <div role="status">
    <span className="sr-only">Loading</span>
    <Panel>
      {[0, 1, 2, 3].map((row) => (
        <div key={row} className="flex animate-pulse gap-3 px-5 py-5">
          <div className="size-10 shrink-0 rounded-full bg-elevated" />
          <div className="flex-1 space-y-3 py-1">
            <div className="h-4 w-1/3 rounded bg-elevated" />
            <div className="h-4 rounded bg-elevated" />
            <div className="h-4 w-2/3 rounded bg-elevated" />
          </div>
        </div>
      ))}
    </Panel>
  </div>
);

export default ThreadListSkeleton;
