/**
 * @file HeroBanner.tsx
 * @brief The welcome banner.
 */

import Link from "next/link";

import { Button } from "@/Components/ui/button";
import ThreadLine from "./ThreadLine";

/**
 * @brief Invites visitors to join. Shown at the top of the public feed to
 *   people who are not signed in.
 */
const HeroBanner = () => (
  <section className="mb-10 overflow-hidden border-y bg-surface sm:grid sm:grid-cols-[3fr_2fr] sm:rounded-3xl sm:border-x">
    <div className="px-6 pt-12 pb-8 sm:py-16 sm:pr-4 sm:pl-10">
      <h1 className="text-4xl font-bold leading-[1.1] tracking-tight text-balance sm:text-5xl">
        Say more with Bobbin
      </h1>
      <p className="mt-4 max-w-sm text-lg leading-relaxed text-muted">
        Post a thought, follow the replies, and find communities worth talking
        to.
      </p>
      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
        <Button asChild>
          <Link href="/sign-up">Join Bobbin</Link>
        </Button>
        <p className="text-sm text-muted">
          Have an account?{" "}
          <Link
            href="/sign-in"
            className="font-semibold text-foreground underline underline-offset-4 hover:text-primary"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
    <ThreadLine className="h-40 w-full sm:h-full" />
  </section>
);

export default HeroBanner;
