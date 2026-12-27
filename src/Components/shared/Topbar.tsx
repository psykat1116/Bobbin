/**
 * @file Topbar.tsx
 * @brief The bar at the top of every page.
 */

"use client";
import Link from "next/link";
import { LogOut, Users } from "lucide-react";
import { OrganizationSwitcher, Show, SignOutButton } from "@clerk/nextjs";

import { Button } from "@/Components/ui/button";
import Logo from "./Logo";
import ThemeSwitcher from "./ThemeSwitcher";

/**
 * @brief Shows the logo, the theme menu and the account controls.
 *
 * On phones it also holds the links that don't fit into the tab bar.
 */
const Topbar = () => (
  <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur-lg">
    <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
      <Link href="/" className="flex items-center gap-3">
        <Logo />
        <span className="text-lg font-bold tracking-tight max-sm:sr-only">
          Bobbin
        </span>
      </Link>
      <div className="flex items-center gap-1">
        <ThemeSwitcher />
        <Show when="signed-in">
          <OrganizationSwitcher />
          <Button asChild variant="ghost" size="icon" className="md:hidden">
            <Link href="/communities" aria-label="Communities">
              <Users aria-hidden className="size-5" />
            </Link>
          </Button>
          <SignOutButton redirectUrl="/sign-in">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Log out"
              className="md:hidden"
            >
              <LogOut aria-hidden className="size-5" />
            </Button>
          </SignOutButton>
        </Show>
        <Show when="signed-out">
          <Button asChild variant="outline" size="sm">
            <Link href="/sign-in">Sign in</Link>
          </Button>
        </Show>
      </div>
    </div>
  </header>
);

export default Topbar;
