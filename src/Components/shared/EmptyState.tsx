/**
 * @file EmptyState.tsx
 * @brief What a page or list shows when there is nothing to list.
 */

import type { LucideIcon } from "lucide-react";

/** @brief The message. */
interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  /** What to do about it, or why it is empty */
  description?: string;
  /** A button that helps, if there is one */
  children?: React.ReactNode;
}

/** @brief Shows an icon and a message in the middle of the space. */
const EmptyState = ({
  icon: Icon,
  title,
  description,
  children,
}: EmptyStateProps) => (
  <div className="flex flex-col items-center px-6 py-16 text-center">
    <Icon aria-hidden className="size-8 text-muted" strokeWidth={1.5} />
    <p className="mt-4 max-w-full font-semibold wrap-anywhere">{title}</p>
    {description && (
      <p className="mt-1 max-w-xs text-sm text-muted wrap-anywhere">{description}</p>
    )}
    {children && <div className="mt-6">{children}</div>}
  </div>
);

export default EmptyState;
