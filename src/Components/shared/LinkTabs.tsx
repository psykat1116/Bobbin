/**
 * @file LinkTabs.tsx
 * @brief Tabs that are links, above the home feed and the search results.
 */

import Link from "next/link";

import { cn } from "@/lib/utils";

/**
 * @brief Switches between views of a page.
 *
 * These are links, so the back button and sharing work and only one view is
 * loaded.
 *
 * @param props `label` names the tabs for screen readers. `active` is the
 *   value of the current tab.
 */
const LinkTabs = ({
  label,
  tabs,
  active,
}: {
  label: string;
  tabs: { value: string; label: string; href: string }[];
  active: string;
}) => (
  <nav aria-label={label} className="mb-6 flex border-b">
    {tabs.map(({ value, label, href }) => (
      <Link
        key={value}
        href={href}
        aria-current={value === active ? "page" : undefined}
        className={cn(
          "-mb-px flex h-12 flex-1 items-center justify-center border-b-2 font-semibold transition-colors focus-visible:-outline-offset-2",
          value === active
            ? "border-primary text-foreground"
            : "border-transparent text-muted hover:text-foreground"
        )}
      >
        {label}
      </Link>
    ))}
  </nav>
);

export default LinkTabs;
