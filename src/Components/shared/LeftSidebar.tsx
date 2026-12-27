/**
 * @file LeftSidebar.tsx
 * @brief Navigation on tablets and desktops.
 */

"use client";
import Link from "next/link";
import { LogOut } from "lucide-react";
import { Show, SignOutButton } from "@clerk/nextjs";

import { cn } from "@/lib/utils";
import NavIcon from "./NavIcon";
import { useNavLinks } from "./useNavLinks";

/** @brief Look shared by the links and the log out button. */
const itemClass =
  "flex h-12 items-center gap-4 rounded-xl px-3 font-medium transition-colors duration-200 max-xl:w-12";

/**
 * @brief The main navigation. Shows only icons until the screen is wide enough
 *   for labels.
 */
const LeftSidebar = () => {
  const links = useNavLinks();
  return (
    <aside className="sticky top-16 flex h-[calc(100dvh-4rem)] shrink-0 flex-col justify-between overflow-y-auto py-8 max-md:hidden xl:w-56">
      <nav aria-label="Main" className="flex flex-col gap-1 p-1">
        {links.map(({ icon, label, href, isActive, unread }) => (
          <Link
            key={label}
            href={href}
            aria-label={unread ? `${label}, ${unread} unread` : label}
            title={label}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              itemClass,
              isActive
                ? "bg-elevated text-foreground"
                : "text-muted hover:bg-surface hover:text-foreground"
            )}
          >
            <NavIcon icon={icon} isActive={isActive} unread={unread} />
            <span className="max-xl:hidden">{label}</span>
          </Link>
        ))}
      </nav>
      <Show when="signed-in">
        <div className="p-1">
          <SignOutButton redirectUrl="/sign-in">
            <button
              type="button"
              aria-label="Log out"
              title="Log out"
              className={cn(
                itemClass,
                "w-full text-muted hover:bg-surface hover:text-destructive"
              )}
            >
              <LogOut aria-hidden className="size-6 shrink-0" />
              <span className="max-xl:hidden">Log out</span>
            </button>
          </SignOutButton>
        </div>
      </Show>
    </aside>
  );
};

export default LeftSidebar;
