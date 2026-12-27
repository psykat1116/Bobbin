/**
 * @file topics.ts
 * @brief Finds "#topics" in text.
 *
 * Has no server code, so cards and server actions share the same rules.
 */

/** @brief How many topics one thread can have. */
export const MAX_TOPICS = 10;

/** @brief The longest topic, in characters. */
const MAX_LENGTH = 50;

/**
 * @brief Matches one topic and captures its name.
 *
 * Needs a letter, so "#1" is not a topic. Skips a "#" inside a word, address
 * or link.
 */
export const TOPIC =
  /(?<![\p{L}\p{M}\p{N}_#&/.@?=-])#(?=[\p{N}_]*\p{L})([\p{L}\p{M}\p{N}_]+)/gu;

/**
 * @brief Brings a topic into the form it is stored in, so that "#Maps" and
 *   "#maps" are the same.
 *
 * @param name A topic without its "#".
 */
export const normalizeTopic = (name: string) =>
  name.normalize("NFC").toLowerCase();

/**
 * @brief Lists the topics in a text.
 *
 * @param text The text of a thread.
 * @returns Normalized names without repeats, at most {@link MAX_TOPICS}.
 */
export function findTopics(text: string): string[] {
  const names = [...text.matchAll(TOPIC)]
    .map((match) => normalizeTopic(match[1]))
    .filter((name) => name.length <= MAX_LENGTH);
  return [...new Set(names)].slice(0, MAX_TOPICS);
}

/**
 * @brief Reads the topic from the address of its page.
 *
 * @param segment The last part of the path, still encoded.
 * @returns The normalized name, or null when it can't be a topic.
 */
export function topicFromPath(segment: string): string | null {
  try {
    const name = normalizeTopic(decodeURIComponent(segment));
    return findTopics(`#${name}`)[0] === name ? name : null;
  } catch {
    // Not valid percent-encoding
    return null;
  }
}

/**
 * @brief The address of a topic's page.
 *
 * @param topic A normalized name.
 */
export const topicPath = (topic: string) =>
  `/topics/${encodeURIComponent(topic)}`;
