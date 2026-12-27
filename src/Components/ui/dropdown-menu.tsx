/**
 * @file dropdown-menu.tsx
 * @brief Dropdown menus, built on Radix, which handles focus and the keyboard.
 */

"use client";

import * as React from "react";
import * as MenuPrimitive from "@radix-ui/react-dropdown-menu";
import { Check } from "lucide-react";

import { cn } from "@/lib/utils";

/** @brief Holds the button and its menu. */
const DropdownMenu = MenuPrimitive.Root;
/** @brief The button that opens the menu. */
const DropdownMenuTrigger = MenuPrimitive.Trigger;
/** @brief Items of which one is chosen. */
const DropdownMenuRadioGroup = MenuPrimitive.RadioGroup;

/** @brief Look shared by all items. */
const itemClass =
  "flex h-11 cursor-pointer items-center gap-3 rounded-lg px-3 text-sm font-medium outline-none select-none data-highlighted:bg-border";

/** @brief The menu itself. */
function DropdownMenuContent({
  className,
  ...props
}: React.ComponentProps<typeof MenuPrimitive.Content>) {
  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.Content
        align="end"
        sideOffset={4}
        className={cn(
          "z-40 min-w-44 rounded-xl border bg-elevated p-1 shadow-2xl",
          className
        )}
        {...props}
      />
    </MenuPrimitive.Portal>
  );
}

/** @brief An item that does something. */
function DropdownMenuItem({
  className,
  ...props
}: React.ComponentProps<typeof MenuPrimitive.Item>) {
  return (
    <MenuPrimitive.Item
      className={cn(itemClass, className)}
      {...props}
    />
  );
}

/** @brief An item in a radio group, with a check mark when it is chosen. */
function DropdownMenuRadioItem({
  className,
  children,
  ...props
}: React.ComponentProps<typeof MenuPrimitive.RadioItem>) {
  return (
    <MenuPrimitive.RadioItem className={cn(itemClass, className)} {...props}>
      {children}
      <MenuPrimitive.ItemIndicator className="ml-auto text-primary">
        <Check aria-hidden className="size-4" />
      </MenuPrimitive.ItemIndicator>
    </MenuPrimitive.RadioItem>
  );
}

export {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
};
