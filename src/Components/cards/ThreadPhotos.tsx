/**
 * @file ThreadPhotos.tsx
 * @brief The photos on a thread, and the viewer that opens them.
 */

"use client";
import { useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

import { Button } from "@/Components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
} from "@/Components/ui/dialog";
import type { Photo } from "@/lib/photos";
import { cn } from "@/lib/utils";

/**
 * @brief Shows one photo large, or several in a row that scrolls sideways.
 *
 * A click opens a photo in full, where the arrow keys and buttons go through
 * the rest.
 *
 * @param props `authorName` is used to describe the photos to screen readers.
 */
const ThreadPhotos = ({
  photos,
  authorName,
}: {
  photos: Photo[];
  authorName: string;
}) => {
  const [open, setOpen] = useState<number | null>(null);
  const single = photos.length === 1;
  /** @brief Describes a photo by its position and author. */
  const label = (index: number) =>
    single
      ? `Photo by ${authorName}`
      : `Photo ${index + 1} of ${photos.length} by ${authorName}`;
  /**
   * @brief Moves the open photo forwards or backwards, and stops at either
   *   end.
   */
  const step = (by: number) =>
    setOpen((index) =>
      index === null
        ? null
        : Math.min(Math.max(index + by, 0), photos.length - 1)
    );
  const current = open === null ? null : photos[open];

  return (
    <>
      <div className={cn("mt-3", !single && "flex gap-2 overflow-x-auto pb-1")}>
        {photos.map(({ url, width, height }, index) => (
          <button
            key={url}
            type="button"
            onClick={() => setOpen(index)}
            aria-label={`Open ${label(index)}`}
            className="block max-w-full shrink-0 overflow-hidden rounded-xl border focus-visible:-outline-offset-2"
          >
            <Image
              src={url}
              alt=""
              width={width}
              height={height}
              sizes="(min-width: 640px) 600px, 90vw"
              className={
                single
                  ? "h-auto max-h-108 w-auto max-w-full object-cover"
                  : "h-64 w-auto max-w-64 object-cover sm:max-w-80"
              }
            />
          </button>
        ))}
      </div>

      <Dialog open={open !== null} onOpenChange={() => setOpen(null)}>
        <DialogContent
          aria-describedby={undefined}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") step(-1);
            if (e.key === "ArrowRight") step(1);
          }}
          className="flex w-auto max-w-[calc(100%-2rem)] flex-col gap-3 p-3"
        >
          <div className="flex items-center justify-between gap-4 pl-2">
            <DialogTitle className="min-w-0 truncate text-sm font-medium text-muted">
              {open !== null && label(open)}
            </DialogTitle>
            <DialogClose asChild>
              <Button variant="ghost" size="icon" aria-label="Close">
                <X aria-hidden className="size-5" />
              </Button>
            </DialogClose>
          </div>
          {current && (
            <Image
              key={current.url}
              src={current.url}
              alt={label(open!)}
              width={current.width}
              height={current.height}
              sizes="100vw"
              className="mx-auto h-auto max-h-[calc(100dvh-12rem)] w-auto max-w-full rounded-lg object-contain"
            />
          )}
          {!single && (
            <div className="flex justify-center gap-2">
              <Button
                variant="ghost"
                size="icon"
                aria-label="Previous photo"
                disabled={open === 0}
                onClick={() => step(-1)}
              >
                <ChevronLeft aria-hidden className="size-5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Next photo"
                disabled={open === photos.length - 1}
                onClick={() => step(1)}
              >
                <ChevronRight aria-hidden className="size-5" />
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};

export default ThreadPhotos;
