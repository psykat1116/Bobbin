/**
 * @file Panel.tsx
 * @brief The surface lists sit on.
 */

import { cn } from "@/lib/utils";

/**
 * @brief Holds a list, with a line between its items. Edge to edge on phones.
 */
const Panel = ({ className, ...props }: React.ComponentProps<"div">) => (
  <div
    className={cn(
      "divide-y divide-border overflow-hidden border-y bg-surface sm:rounded-2xl sm:border-x",
      className
    )}
    {...props}
  />
);

export default Panel;
