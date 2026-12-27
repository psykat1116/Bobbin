/**
 * @file mentions.ts
 * @brief Finds "@username" mentions in text, and splits text into links.
 *
 * Has no server code, so forms, cards and server actions share the same rules.
 */

import { normalizeTopic, TOPIC } from "./topics";

/**
 * @brief How many people one thread can mention. Enough for a conversation,
 *   too few to notify everyone.
 */
export const MAX_MENTIONS = 10;

/**
 * @brief Matches one mention and captures the username.
 *
 * Skips an "@" inside a word, address or link, and leaves out the full stop
 * that ends a sentence.
 */
const MENTION =
  /(?<![\p{L}\p{N}_.@/-])@([\p{L}\p{N}_](?:[\p{L}\p{N}_.-]{0,28}[\p{L}\p{N}_])?)/gu;

/**
 * @brief Lists the usernames mentioned in a text.
 *
 * @param text The text of a thread.
 * @returns Usernames in lower case and without repeats, at most
 *   {@link MAX_MENTIONS}. They may not belong to anyone.
 */
export function findMentions(text: string): string[] {
  const names = [...text.matchAll(MENTION)].map((match) =>
    match[1].toLowerCase()
  );
  return [...new Set(names)].slice(0, MAX_MENTIONS);
}

/** @brief A piece of a thread's text. */
export interface TextPart {
  text: string;
  /** Set on mentions, in lower case */
  username?: string;
  /** Set on topics, normalized */
  topic?: string;
}

/** @brief Matches a mention or a topic, whichever comes first. */
const LINK = new RegExp(`${MENTION.source}|${TOPIC.source}`, "gu");

/**
 * @brief Splits a text into plain parts, mentions and topics, in order.
 *
 * @param text The text of a thread.
 * @returns The parts. Joining every `text` gives the original back.
 */
export function splitText(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let end = 0;
  for (const match of text.matchAll(LINK)) {
    const [whole, username, topic] = match;
    parts.push({ text: text.slice(end, match.index) });
    parts.push({
      text: whole,
      ...(username && { username: username.toLowerCase() }),
      ...(topic && { topic: normalizeTopic(topic) }),
    });
    end = match.index + whole.length;
  }
  parts.push({ text: text.slice(end) });
  return parts;
}

/**
 * @brief Finds the unfinished mention right before the cursor.
 *
 * @param textBeforeCursor Everything in the text box up to the cursor.
 * @returns The part after the "@", or null when no mention is being typed.
 */
export function mentionBeingTyped(textBeforeCursor: string) {
  return (
    /(?<![\p{L}\p{N}_.@/-])@([\p{L}\p{N}_.-]{1,30})$/u.exec(
      textBeforeCursor
    )?.[1] ?? null
  );
}
