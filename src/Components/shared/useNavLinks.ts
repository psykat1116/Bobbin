/**
 * @file useNavLinks.ts
 * @brief Navigation links for the current person and page.
 */

"use client";
import { useAuth } from "@clerk/nextjs";
import { usePathname } from "next/navigation";

import { navLinks } from "@/Constant/menu";
import { useUnreadCount } from "./UnreadActivity";

/**
 * @brief Completes the navigation links.
 *
 * @returns The links, each with its final `href`, whether it `isActive`, and how
 *   much is `unread`. The profile link leads to sign in for visitors.
 */
export function useNavLinks() {
  const pathname = usePathname();
  const { userId } = useAuth();
  const unreadCount = useUnreadCount();

  return navLinks.map((link) => {
    const href =
      link.route === "/profile"
        ? userId
          ? `/profile/${userId}`
          : "/sign-in"
        : link.route;
    const isActive =
      pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
    const unread = link.route === "/activity" ? unreadCount : 0;
    return { ...link, href, isActive, unread };
  });
}
