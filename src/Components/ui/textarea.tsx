/**
 * @file textarea.tsx
 * @brief The app's multi-line text input.
 */

import * as React from "react";

import { cn } from "@/lib/utils";

/** @brief A text field for several lines. */
function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      className={cn(
        "field-sizing-content min-h-28 w-full resize-none rounded-xl border bg-elevated px-4 py-3 text-base leading-relaxed text-foreground transition-colors placeholder:text-muted hover:border-muted/40 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive",
        className
      )}
      {...props}
    />
  );
}

export { Textarea };
