/**
 * @file core.ts
 * @brief The upload routes: who may upload what, and what happens afterwards.
 */

import { createUploadthing, type FileRouter } from "uploadthing/next";
import { UploadThingError } from "uploadthing/server";
import { auth } from "@clerk/nextjs/server";

import { recordUpload } from "@/lib/data/upload";
import { MAX_PHOTO_SIZE, MAX_PHOTOS, PHOTO_TYPES } from "@/lib/photos";

/** @brief Builds one upload route. */
const f = createUploadthing();

/**
 * @brief Allows an upload only for signed-in people.
 *
 * @returns The Clerk id, handed to `onUploadComplete` as `metadata`.
 * @throws UploadThingError when nobody is signed in.
 */
async function requireUser() {
  const { userId } = await auth();
  if (!userId) throw new UploadThingError("Unauthorized");
  // Handed to onUploadComplete as `metadata`
  return { userId };
}

/** @brief All upload routes of the app. */
export const ourFileRouter = {
  /** Profile photo */
  media: f({ image: { maxFileSize: "4MB", maxFileCount: 1 } })
    .middleware(requireUser)
    .onUploadComplete(() => {}),

  /**
   * Photos on threads. Each one is recorded with its owner, so posting can
   * check it.
   */
  threadPhotos: f({
    image: { maxFileSize: MAX_PHOTO_SIZE, maxFileCount: MAX_PHOTOS },
  })
    .middleware(async ({ files }) => {
      if (files.some((file) => !PHOTO_TYPES.includes(file.type))) {
        throw new UploadThingError("Unsupported image type");
      }
      return requireUser();
    })
    .onUploadComplete(async ({ metadata, file }) => {
      await recordUpload(file.key, file.ufsUrl, metadata.userId);
    }),
} satisfies FileRouter;

/** @brief The routes as a type, for typed uploads in the browser. */
export type OurFileRouter = typeof ourFileRouter;
