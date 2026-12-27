/**
 * @file feed.ts
 * @brief How long the lists are that grow while scrolling.
 */

/** @brief How many threads to show at first, and to add each time. */
export const PAGE_SIZE = 30;

/**
 * @brief The longest list. Every step reloads all of it, so it can't grow
 *   forever.
 */
export const MAX_THREADS = 600;

/**
 * @brief Reads the length of a list from the address.
 *
 * @param show The value of `?show=`, which can be anything.
 * @returns A number from {@link PAGE_SIZE} to {@link MAX_THREADS}.
 */
export function parseLimit(show: unknown) {
  return Math.min(
    Math.max(Math.floor(Number(show)) || PAGE_SIZE, PAGE_SIZE),
    MAX_THREADS
  );
}
