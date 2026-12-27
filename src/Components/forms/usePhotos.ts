/**
 * @file usePhotos.ts
 * @brief State of the photos picked for a post or reply.
 */

"use client";
import { useEffect, useRef, useState } from "react";

import {
  MAX_PHOTO_BYTES,
  MAX_PHOTO_SIZE,
  MAX_PHOTOS,
  PHOTO_TYPES,
  type PhotoRef,
} from "@/lib/photos";
import { useUploadThing } from "@/lib/uploadthing";

/** @brief A photo that was picked but isn't posted yet. */
export interface PickedPhoto {
  file: File;
  /** Local URL of the photo. Also identifies it in the list. */
  preview: string;
  /** In pixels, as is `height` */
  width: number;
  height: number;
}

/**
 * @brief Opens a file as an image to learn its size.
 *
 * @param file The picked file.
 * @returns The photo with a preview.
 * @throws Rejects when the file isn't an image after all.
 */
function readPhoto(file: File): Promise<PickedPhoto> {
  return new Promise((resolve, reject) => {
    const preview = URL.createObjectURL(file);
    const image = new window.Image();
    image.onload = () =>
      resolve({
        file,
        preview,
        width: image.naturalWidth,
        height: image.naturalHeight,
      });
    image.onerror = () => {
      URL.revokeObjectURL(preview);
      reject(new Error("Not an image"));
    };
    image.src = preview;
  });
}

/**
 * @brief Manages photos picked for a post. They are uploaded only when it is
 *   submitted.
 *
 * @returns The photos, the current problem in words, and functions to add,
 *   remove, clear and upload.
 */
export function usePhotos() {
  const [photos, setPhotos] = useState<PickedPhoto[]>([]);
  const [error, setError] = useState("");
  const { startUpload } = useUploadThing("threadPhotos");
  // Keeps a retry after a failed post from uploading the same files again
  const uploadedKeys = useRef(new Map<File, string>());
  const previews = useRef(new Set<string>());

  useEffect(() => {
    const urls = previews.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  /**
   * @brief Adds photos, up to the limit. Explains what was left out.
   *
   * @param files The picked files.
   */
  const add = async (files: File[]) => {
    setError("");
    const usable = files.filter(
      (file) => PHOTO_TYPES.includes(file.type) && file.size <= MAX_PHOTO_BYTES
    );
    const results = await Promise.allSettled(usable.map(readPhoto));
    const read = results.flatMap((result) =>
      result.status === "fulfilled" ? [result.value] : []
    );
    read.forEach(({ preview }) => previews.current.add(preview));

    const room = MAX_PHOTOS - photos.length;
    setPhotos((current) => [...current, ...read].slice(0, MAX_PHOTOS));
    if (read.length < files.length) {
      setError(`Use JPG, PNG, WebP or GIF photos under ${MAX_PHOTO_SIZE}.`);
    } else if (read.length > room) {
      setError(`You can add up to ${MAX_PHOTOS} photos.`);
    }
  };

  /**
   * @brief Removes one photo.
   *
   * @param preview Its preview URL.
   */
  const remove = (preview: string) => {
    setError("");
    setPhotos((current) => current.filter((p) => p.preview !== preview));
  };

  /** @brief Removes all photos, for example after posting. */
  const clear = () => {
    setError("");
    setPhotos([]);
  };

  /**
   * @brief Uploads what isn't uploaded yet.
   *
   * @returns The references that the server actions expect.
   * @throws Error if any photo fails.
   */
  const upload = async (): Promise<PhotoRef[]> => {
    const keys = uploadedKeys.current;
    const pending = photos.map((p) => p.file).filter((file) => !keys.has(file));
    if (pending.length > 0) {
      const uploaded = await startUpload(pending);
      if (uploaded?.length !== pending.length) throw new Error("Upload failed");
      pending.forEach((file, index) => keys.set(file, uploaded[index].key));
    }
    return photos.map(({ file, width, height }) => ({
      key: keys.get(file)!,
      width,
      height,
    }));
  };

  return { photos, error, add, remove, clear, upload };
}
