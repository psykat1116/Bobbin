/**
 * @file uploadthing.ts
 * @brief Typed UploadThing helpers for the browser.
 */

import { generateReactHelpers } from "@uploadthing/react";

import type { OurFileRouter } from "@/app/api/uploadthing/core";

/**
 * @brief Upload functions that know the app's own upload routes.
 *
 * `useUploadThing` is the hook the forms use. The routes are defined in
 * app/api/uploadthing/core.ts.
 */
export const { useUploadThing, uploadFiles } =
  generateReactHelpers<OurFileRouter>();
