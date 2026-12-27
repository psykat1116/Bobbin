/**
 * @file NavIcon.tsx
 * @brief The icon of a navigation link.
 */

import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * @brief Shows an icon, with a number on it when something is unread.
 *
 * Decorative: the link itself says how much is unread.
 *
 * @param props `unread` shows as "9+" from ten on, and not at all when 0.
 */
const NavIcon = ({
  icon: Icon,
  isActive,
  unread,
}: {
  icon: LucideIcon;
  isActive: boolean;
  unread: number;
}) => (
  <span aria-hidden className="relative shrink-0">
    <Icon className={cn("size-6", isActive && "text-primary")} />
    {unread > 0 && (
      <span className="absolute -top-2 left-3 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-semibold text-on-primary tabular-nums ring-2 ring-background">
        {unread > 9 ? "9+" : unread}
      </span>
    )}
  </span>
);

export default NavIcon;
