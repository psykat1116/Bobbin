/**
 * @file upload.ts
 * @brief Keeps track of thread photos in UploadThing storage.
 */

import "server-only";
import { UTApi } from "uploadthing/server";

import Upload from "../models/upload.model";
import { connectToDB } from "../mongoose";
import type { Photo, PhotoRef } from "../photos";

/**
 * @brief Remembers who uploaded a file. Called by the signed upload callback.
 *
 * @param key UploadThing file key.
 * @param url Where the file can be loaded from.
 * @param owner Clerk id of the person who uploaded it.
 */
export async function recordUpload(key: string, url: string, owner: string) {
  await connectToDB();
  await Upload.create({ key, url, owner });
}

/**
 * @brief Reserves uploaded photos for a thread. All of them, or none.
 *
 * @param threadId Mongo _id the thread is going to have.
 * @param owner Clerk id of the person posting.
 * @param photos The photos to attach, in display order.
 * @returns The photos as stored on a thread, or null unless every one was
 *   uploaded by `owner` and is not on a thread already.
 */
export async function claimPhotos(
  threadId: unknown,
  owner: string,
  photos: PhotoRef[]
): Promise<Photo[] | null> {
  if (photos.length === 0) return [];
  await connectToDB();
  const keys = photos.map((photo) => photo.key);
  const { modifiedCount } = await Upload.updateMany(
    { key: { $in: keys }, owner, thread: null },
    { thread: threadId }
  );
  if (modifiedCount !== photos.length) {
    await Upload.updateMany({ thread: threadId }, { thread: null });
    return null;
  }
  const uploads = await Upload.find({ thread: threadId });
  const urls = new Map(uploads.map((upload) => [upload.key, upload.url]));
  return photos.map(({ key, width, height }) => ({
    url: urls.get(key),
    width,
    height,
  }));
}

/**
 * @brief Removes the stored files of deleted threads.
 *
 * Never throws. If it fails, the rows stay behind, so the files can still be
 * found and removed.
 *
 * @param threadIds Mongo _ids of the deleted threads.
 */
export async function deletePhotos(threadIds: unknown[]) {
  try {
    const uploads = await Upload.find({ thread: { $in: threadIds } });
    if (uploads.length === 0) return;
    await new UTApi().deleteFiles(uploads.map((upload) => upload.key));
    await Upload.deleteMany({ _id: { $in: uploads.map(({ _id }) => _id) } });
  } catch (error) {
    // The rows stay behind, so the files can still be found and removed
    console.error("Failed to delete photos:", error);
  }
}
