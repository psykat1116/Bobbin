/**
 * @file tabs.tsx
 * @brief Tabs, built on Radix, which handles the keyboard.
 */

"use client";

import * as React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";

import { cn } from "@/lib/utils";

/** @brief Holds the tabs and their panels. */
const Tabs = TabsPrimitive.Root;

/** @brief The row of tabs. */
function TabsList({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      className={cn("flex w-full border-b", className)}
      {...props}
    />
  );
}

/** @brief One tab. Moves closer to its neighbours on narrow phones. */
function TabsTrigger({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      className={cn(
        "-mb-px inline-flex h-12 flex-1 items-center justify-center gap-2 border-b-2 max-xs:gap-1 border-transparent text-sm font-medium text-muted transition-colors hover:text-foreground focus-visible:-outline-offset-2 data-[state=active]:border-primary data-[state=active]:text-foreground",
        className
      )}
      {...props}
    />
  );
}

/** @brief The panel that belongs to a tab. */
const TabsContent = TabsPrimitive.Content;

export { Tabs, TabsList, TabsTrigger, TabsContent };
