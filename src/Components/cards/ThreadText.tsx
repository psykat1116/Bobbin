/**
 * @file ThreadText.tsx
 * @brief The text of a thread.
 */

import Link from "next/link";

import { splitText } from "@/lib/mentions";
import { topicPath } from "@/lib/topics";

/** @brief Someone a thread mentions, as stored on it. */
export interface Mention {
  /** As it was written in the text */
  username: string;
  /** Null when the profile is gone */
  user: { id: string } | null;
}

/**
 * @brief Shows thread text with links on people and topics.
 *
 * Only what is stored on the thread becomes a link, so an "@word" that is nobody
 * stays plain text, and every topic link leads to a page with this thread.
 */
const ThreadText = ({
  text,
  mentions,
  topics,
}: {
  text: string;
  mentions: Mention[];
  topics: string[];
}) => {
  const people = new Map(
    mentions.map(({ username, user }) => [username, user?.id])
  );
  return splitText(text).map((part, index) => {
    const id = part.username && people.get(part.username);
    const href = id
      ? `/profile/${id}`
      : part.topic && topics.includes(part.topic) && topicPath(part.topic);
    return href ? (
      <Link
        key={index}
        href={href}
        className="font-medium text-primary hover:underline"
      >
        {part.text}
      </Link>
    ) : (
      part.text
    );
  });
};

export default ThreadText;
