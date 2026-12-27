/**
 * @file PhotoPicker.tsx
 * @brief The visible parts of picking photos: the button and the previews.
 *
 * Their state lives in {@link usePhotos}.
 */

"use client";
import { useRef } from "react";
import { ImagePlus, X } from "lucide-react";

import { Button } from "@/Components/ui/button";
import { MAX_PHOTOS, PHOTO_TYPES } from "@/lib/photos";
import type { PickedPhoto } from "./usePhotos";

/**
 * @brief Opens the file picker. Off when the thread is full or uploads aren't
 *   set up.
 *
 * @param props `count` is how many photos were picked so far. `enabled` is
 *   false when the server has no working upload token.
 */
export const AddPhotosButton = ({
  count,
  enabled,
  disabled,
  onAdd,
}: {
  count: number;
  /** False when the server has no working upload token. */
  enabled: boolean;
  disabled: boolean;
  onAdd: (files: File[]) => void;
}) => {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        accept={PHOTO_TYPES.join(",")}
        aria-label="Photos"
        onChange={(e) => {
          onAdd(Array.from(e.target.files ?? []));
          // Lets the same file be picked again after it was removed
          e.target.value = "";
        }}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={enabled ? "Add photos" : "Photo uploads aren't set up"}
        title={enabled ? "Add photos" : "Photo uploads aren't set up"}
        disabled={!enabled || disabled || count >= MAX_PHOTOS}
        onClick={() => input.current?.click()}
      >
        <ImagePlus aria-hidden className="size-5" />
      </Button>
    </>
  );
};

/**
 * @brief Shows the picked photos with a remove button each, and any problem
 *   below them.
 *
 * @param props `onRemove` gets the preview URL of the photo to remove.
 */
export const PhotoPreviews = ({
  photos,
  error,
  disabled,
  onRemove,
}: {
  photos: PickedPhoto[];
  error: string;
  disabled: boolean;
  onRemove: (preview: string) => void;
}) => (
  <>
    {photos.length > 0 && (
      <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {photos.map(({ preview }, index) => (
          <li key={preview} className="relative aspect-square">
            {/* A local preview, so there is nothing for next/image to do */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={preview}
              alt={`Photo ${index + 1}`}
              className="size-full rounded-xl border object-cover"
            />
            <button
              type="button"
              disabled={disabled}
              onClick={() => onRemove(preview)}
              aria-label={`Remove photo ${index + 1}`}
              className="absolute top-0 right-0 flex size-11 items-center justify-center disabled:opacity-50"
            >
              <span className="flex size-7 items-center justify-center rounded-full bg-background/80 text-foreground">
                <X aria-hidden className="size-4" />
              </span>
            </button>
          </li>
        ))}
      </ul>
    )}
    {error && (
      <p role="alert" className="mt-2 text-sm font-medium text-destructive">
        {error}
      </p>
    )}
  </>
);
