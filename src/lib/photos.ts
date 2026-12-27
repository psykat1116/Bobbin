/**
 * @file photos.ts
 * @brief Limits and types for thread photos, shared by the picker, the server
 *   actions and the upload route.
 */

/** @brief How many photos one thread can have. */
export const MAX_PHOTOS = 4;
/**
 * @brief Largest photo, in the form UploadThing expects and people can read.
 */
export const MAX_PHOTO_SIZE = "8MB";
/** @brief The same limit as {@link MAX_PHOTO_SIZE}, in bytes. */
export const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
/** @brief Accepted file types. No SVG: next/image refuses to serve it. */
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

/** @brief What the browser sends to attach an uploaded photo to a thread. */
export interface PhotoRef {
  /** UploadThing file key. The server looks up the URL itself. */
  key: string;
  /** In pixels, as is `height`. Only used to reserve space on the page. */
  width: number;
  height: number;
}

/** @brief A photo as stored on a thread. */
export interface Photo {
  url: string;
  width: number;
  height: number;
}
