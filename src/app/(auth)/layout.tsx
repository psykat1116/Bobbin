/**
 * @file layout.tsx
 * @brief Layout of the sign-in, sign-up and onboarding pages.
 */

import Link from "next/link";

import Logo from "@/Components/shared/Logo";
import ThemeSwitcher from "@/Components/shared/ThemeSwitcher";
import ThreadLine from "@/Components/shared/ThreadLine";
import AuthHeadline from "./AuthHeadline";

/**
 * @brief Puts the form next to a violet panel, or below it on small screens.
 */
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="relative min-h-dvh lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="relative flex h-36 overflow-hidden bg-primary text-on-primary sm:h-44 lg:sticky lg:top-0 lg:h-dvh lg:flex-col">
        <Link
          href="/"
          className="relative z-10 flex items-center gap-3 self-start p-5 outline-on-primary sm:p-8 lg:px-12 lg:pt-10"
        >
          <Logo className="size-10 bg-white text-[#5a4be0]" />
          <span className="text-xl font-bold tracking-tight">Bobbin</span>
        </Link>
        <ThreadLine
          whole
          front="stroke-on-primary"
          back="stroke-primary-hover"
          className="ml-auto h-64 w-1/2 shrink-0 self-center overflow-visible sm:h-80 lg:h-auto lg:min-h-0 lg:w-full lg:flex-1 lg:shrink"
        />
        <AuthHeadline />
      </aside>
      <ThemeSwitcher className="absolute top-4 right-4 z-20 border bg-background" />
      <main className="flex justify-center px-5 py-10 sm:px-8 lg:items-center lg:py-16">
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}
