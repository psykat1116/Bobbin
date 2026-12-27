/**
 * @file PopularTopics.tsx
 * @brief The topics people are writing about.
 */

import Link from "next/link";

import type { PopularTopic } from "@/lib/data/thread";
import { topicPath } from "@/lib/topics";

/** @brief Links to popular topics. Shows nothing when there are none. */
const PopularTopics = ({ topics }: { topics: PopularTopic[] }) =>
  topics.length > 0 && (
    <section>
      <h2 className="px-3 text-sm font-semibold text-muted">Popular topics</h2>
      <ul className="mt-2">
        {topics.map(({ name, people }) => (
          <li key={name}>
            <Link
              href={topicPath(name)}
              className="flex min-h-11 items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm transition-colors hover:bg-surface"
            >
              <span className="min-w-0 truncate font-semibold">#{name}</span>
              <span className="shrink-0 text-muted">
                {people} {people === 1 ? "person" : "people"}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );

export default PopularTopics;
