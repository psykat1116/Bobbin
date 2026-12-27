/**
 * @file QuotedThread.tsx
 * @brief The smaller thread shown inside a quote.
 */

import Image from "next/image";
import Link from "next/link";

import Avatar from "@/Components/shared/Avatar";
import type { Photo } from "@/lib/photos";

/** @brief The parts of a quoted thread that are shown. */
export interface QuotedThreadView {
  _id: unknown;
  text: string;
  images: Photo[];
  author: { name: string; image: string };
}

/**
 * @brief Shows a quoted thread and links to it.
 *
 * @param props `thread` is null when the quoted thread was deleted. The card
 *   says so.
 */
const QuotedThread = ({ thread }: { thread: QuotedThreadView | null }) => {
  if (!thread?.author) {
    return (
      <p className="mt-3 rounded-xl border px-4 py-3 text-sm text-muted">
        This thread was deleted.
      </p>
    );
  }
  const { author, text, images } = thread;
  return (
    <Link
      href={`/thread/${thread._id}`}
      aria-label={`Quoted thread by ${author.name}`}
      className="mt-3 flex gap-3 rounded-xl border px-4 py-3 transition-colors hover:bg-elevated"
    >
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 text-sm font-semibold">
          <Avatar src={author.image} name={author.name} size={20} />
          <span className="truncate">{author.name}</span>
        </span>
        <span className="mt-1 line-clamp-4 text-sm leading-normal whitespace-pre-line wrap-anywhere">
          {text || (images.length === 1 ? "Photo" : `${images.length} photos`)}
        </span>
      </span>
      {images[0] && (
        <Image
          src={images[0].url}
          alt=""
          width={64}
          height={64}
          className="size-16 shrink-0 rounded-lg object-cover"
        />
      )}
    </Link>
  );
};

export default QuotedThread;
