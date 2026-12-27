/**
 * @file dialog.tsx
 * @brief Dialogs, built on Radix, which handles focus and the keyboard.
 */

"use client";

import * as React from "react";
import * as AlertPrimitive from "@radix-ui/react-alert-dialog";
import * as DialogPrimitive from "@radix-ui/react-dialog";

import { cn } from "@/lib/utils";

/** @brief Look of the darkened page behind a dialog. */
const overlayClass = "fixed inset-0 z-50 bg-black/70";
/** @brief Look of the box, shared by both kinds of dialog. */
const contentClass =
  "fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border bg-surface p-6 shadow-2xl";
/** @brief Look of the title. */
const titleClass = "text-lg font-bold";
/** @brief Look of the text below the title. */
const descriptionClass = "mt-1 text-sm text-muted";

/** @brief A dialog that closes with Escape or a click outside. */
const Dialog = DialogPrimitive.Root;
/** @brief Closes the dialog it is in. */
const DialogClose = DialogPrimitive.Close;

/** @brief The box, with the darkened page behind it. */
function DialogContent({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content>) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className={overlayClass} />
      <DialogPrimitive.Content
        className={cn(contentClass, className)}
        {...props}
      />
    </DialogPrimitive.Portal>
  );
}

/** @brief The title, which screen readers announce. */
function DialogTitle(props: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return <DialogPrimitive.Title className={titleClass} {...props} />;
}

/** @brief The text below the title. */
function DialogDescription(
  props: React.ComponentProps<typeof DialogPrimitive.Description>
) {
  return <DialogPrimitive.Description className={descriptionClass} {...props} />;
}

/**
 * @brief A dialog for confirming something destructive: a click outside
 *   doesn't dismiss it.
 */
const AlertDialog = AlertPrimitive.Root;
/**
 * @brief Closes the dialog without doing anything. Has the focus at the start.
 */
const AlertDialogCancel = AlertPrimitive.Cancel;

/** @brief The box of an alert dialog. */
function AlertDialogContent({
  className,
  ...props
}: React.ComponentProps<typeof AlertPrimitive.Content>) {
  return (
    <AlertPrimitive.Portal>
      <AlertPrimitive.Overlay className={overlayClass} />
      <AlertPrimitive.Content
        className={cn(contentClass, "max-w-sm", className)}
        {...props}
      />
    </AlertPrimitive.Portal>
  );
}

/** @brief The question to answer. */
function AlertDialogTitle(
  props: React.ComponentProps<typeof AlertPrimitive.Title>
) {
  return <AlertPrimitive.Title className={titleClass} {...props} />;
}

/** @brief What is going to happen. */
function AlertDialogDescription(
  props: React.ComponentProps<typeof AlertPrimitive.Description>
) {
  return <AlertPrimitive.Description className={descriptionClass} {...props} />;
}

export {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
};
