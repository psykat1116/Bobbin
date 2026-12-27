/**
 * @file Bottombar.tsx
 * @brief Navigation on phones.
 */

"use client";
import Link from "next/link";

import { cn } from "@/lib/utils";
import NavIcon from "./NavIcon";
import { useNavLinks } from "./useNavLinks";

/**
 * @brief A tab bar fixed to the bottom of the screen. The sidebar replaces it
 *   on larger screens.
 */
const Bottombar = () => {
  const links = useNavLinks().filter((link) => !link.desktopOnly);
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg md:hidden"
    >
      <ul className="flex">
        {links.map(({ icon, label, href, isActive, unread }) => (
          <li key={label} className="flex-1">
            <Link
              href={href}
              aria-label={unread ? `${label}, ${unread} unread` : label}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium transition-colors focus-visible:-outline-offset-2",
                isActive ? "text-foreground" : "text-muted"
              )}
            >
              <NavIcon icon={icon} isActive={isActive} unread={unread} />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
};

export default Bottombar;
