/**
 * @file input.tsx
 * @brief The app's text input.
 */

import * as React from "react";

import { cn } from "@/lib/utils";

/** @brief A single-line text field. */
function Input({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "h-11 w-full rounded-xl border bg-elevated px-4 text-base text-foreground transition-colors placeholder:text-muted hover:border-muted/40 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive",
        className
      )}
      {...props}
    />
  );
}

export { Input };
