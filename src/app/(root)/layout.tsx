/**
 * @file layout.tsx
 * @brief Layout of every page except signing in and onboarding.
 */

import { Suspense } from "react";

import Bottombar from "@/Components/shared/Bottombar";
import LeftSidebar from "@/Components/shared/LeftSidebar";
import RightSidebar from "@/Components/shared/RightSidebar";
import Topbar from "@/Components/shared/Topbar";
import { UnreadProvider } from "@/Components/shared/UnreadActivity";

/**
 * @brief Puts the page between the navigation and the suggestions.
 *
 * The suggestions stream in later, so they never delay the page.
 */
export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <UnreadProvider>
      <a
        href="#content"
        className="sr-only z-50 rounded-full bg-primary px-4 py-2 font-semibold text-on-primary focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <Topbar />
      <div className="mx-auto flex max-w-7xl justify-between gap-8 sm:px-6">
        <LeftSidebar />
        <main
          id="content"
          className="mx-auto w-full max-w-2xl min-w-0 pt-6 pb-28 sm:pt-8 md:pb-16"
        >
          {children}
        </main>
        <Suspense fallback={<div className="w-72 shrink-0 max-lg:hidden" />}>
          <RightSidebar />
        </Suspense>
      </div>
      <Bottombar />
    </UnreadProvider>
  );
}
