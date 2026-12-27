/**
 * @file LoadMore.tsx
 * @brief Infinite scrolling for the feed.
 */

"use client";
import { useEffect, useRef, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

/**
 * @brief Loads a longer list when it scrolls near.
 *
 * The length is in the address, so the whole list stays current after a like
 * or an edit, and going back returns to the same place. It is a link, so it
 * also works by click.
 *
 * @param props `href` is the same page with a longer list.
 */
const LoadMore = ({ href }: { href: string }) => {
  const router = useRouter();
  const ref = useRef<HTMLAnchorElement>(null);
  const [isLoading, startLoading] = useTransition();

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        startLoading(() => router.replace(href, { scroll: false }));
      },
      { rootMargin: "800px" }
    );
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, [href, router]);

  return (
    <Link
      ref={ref}
      href={href}
      replace
      scroll={false}
      prefetch={false}
      className="mx-auto mt-4 flex h-11 w-fit items-center rounded-full px-6 text-sm font-semibold text-muted hover:text-foreground"
    >
      <span role="status">{isLoading ? "Loading…" : "Show more"}</span>
    </Link>
  );
};

export default LoadMore;
