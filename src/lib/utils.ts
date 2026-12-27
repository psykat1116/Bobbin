/**
 * @file utils.ts
 * @brief Small helpers used all over the app.
 */

import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * @brief Joins class names. Later Tailwind classes win over earlier ones.
 *
 * @param inputs Class names, or conditions such as `isActive && "font-bold"`.
 * @returns One string for `className`.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * @brief Makes text safe to use inside a regular expression.
 *
 * @param value Text typed by a person.
 * @returns The same text, with every special character taken literally.
 */
export function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * @brief Writes a time the way a feed does.
 *
 * @param value When it happened.
 * @returns "now", "5m", "3h" or "2d", and the date after a week.
 */
export function formatRelativeTime(value: string | Date) {
  const date = new Date(value);
  const minutes = Math.floor((Date.now() - date.getTime()) / 60_000);
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)}h`;
  if (minutes < 60 * 24 * 7) return `${Math.floor(minutes / 1440)}d`;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/** @brief How long a thread can be edited after posting. */
export const EDIT_WINDOW_MINUTES = 15;

/**
 * @brief Checks whether a thread is still in its edit window.
 *
 * @param createdAt When the thread was posted.
 */
export function isEditable(createdAt: string | Date) {
  const age = Date.now() - new Date(createdAt).getTime();
  return age < EDIT_WINDOW_MINUTES * 60_000;
}
