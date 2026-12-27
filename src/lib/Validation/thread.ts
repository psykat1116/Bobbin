/**
 * @file thread.ts
 * @brief Rules for posts and replies, checked in the form and again on the
 *   server.
 */

import * as z from "zod";

import { MAX_PHOTOS } from "../photos";

/**
 * @brief Builds the rules for a thread's text. It needs some text, unless it
 *   has photos.
 *
 * @param hasPhotos Whether photos are attached.
 * @returns A Zod schema with the text in `thread`.
 */
export const threadValidation = (hasPhotos: boolean) =>
  z.object({
    thread: hasPhotos
      ? z.string().trim()
      : z.string().trim().min(3, { message: "Minimum 3 Characters Needed" }),
  });

/** @brief The values of the post, reply and edit forms. */
export type ThreadValues = z.infer<ReturnType<typeof threadValidation>>;

/** @brief Width or height of a photo in pixels. */
const side = z.number().int().min(1).max(30_000);

/** @brief Checks the list of photos a browser wants to attach. */
export const photosValidation = z
  .array(
    z.object({ key: z.string().min(1).max(300), width: side, height: side })
  )
  .max(MAX_PHOTOS);
