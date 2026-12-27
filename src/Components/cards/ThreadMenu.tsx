/**
 * @file ThreadMenu.tsx
 * @brief The "…" menu on threads, with its two dialogs.
 */

"use client";
import {
  startTransition,
  useOptimistic,
  useState,
  useTransition,
} from "react";
import { unstable_rethrow } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { Bookmark, Ellipsis, Pencil, Trash2 } from "lucide-react";
import { useForm } from "react-hook-form";

import { Button } from "@/Components/ui/button";
import {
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
} from "@/Components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/Components/ui/dropdown-menu";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/Components/ui/form";
import { Textarea } from "@/Components/ui/textarea";
import {
  deleteThread,
  editThread,
  setThreadSaved,
} from "@/lib/actions/thread.actions";
import { cn, EDIT_WINDOW_MINUTES } from "@/lib/utils";
import { threadValidation, type ThreadValues } from "@/lib/Validation/thread";

/** @brief What the menu needs to know about the viewer's own thread. */
interface OwnThread {
  /** The current text, to start editing from */
  content: string;
  /** Makes the text optional */
  hasPhotos: boolean;
  /** False once the edit window has passed */
  canEdit: boolean;
  /** Adds a warning that they will be deleted too */
  hasReplies: boolean;
  /** Set on the thread's own page, which is gone once it is deleted. */
  leaveOnDelete?: boolean;
}

/** @brief The thread the menu belongs to. */
interface ThreadMenuProps {
  /** Mongo _id of the thread */
  threadId: string;
  /** Whether the viewer saved the thread */
  saved: boolean;
  /** Only set when the viewer wrote the thread */
  own?: OwnThread;
}

/**
 * @brief The form inside the edit dialog.
 *
 * @param props `onDone` is called once the new text is saved.
 */
const EditForm = ({
  threadId,
  content,
  hasPhotos,
  onDone,
}: {
  threadId: string;
  content: string;
  hasPhotos: boolean;
  onDone: () => void;
}) => {
  const form = useForm({
    resolver: zodResolver(threadValidation(hasPhotos)),
    defaultValues: { thread: content },
  });
  const { isSubmitting } = form.formState;

  /** @brief Saves the text, or shows why that didn't work. */
  const onSubmit = async (values: ThreadValues) => {
    const { error } = await editThread(threadId, values.thread).catch(() => ({
      error: "Your changes weren't saved. Try again.",
    }));
    if (error) form.setError("thread", { message: error });
    else onDone();
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="mt-5">
        <FormField
          control={form.control}
          name="thread"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="sr-only">Thread text</FormLabel>
              <FormControl>
                <Textarea {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="mt-5 flex justify-end gap-2">
          <DialogClose asChild>
            <Button type="button" variant="ghost">
              Cancel
            </Button>
          </DialogClose>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving…" : "Save"}
          </Button>
        </div>
      </form>
    </Form>
  );
};

/**
 * @brief The dialogs for editing and deleting the viewer's own thread.
 *
 * @param props `open` is the dialog to show, if any.
 */
const OwnThreadDialogs = ({
  threadId,
  own: { content, hasPhotos, hasReplies, leaveOnDelete = false },
  open,
  onClose,
}: {
  threadId: string;
  own: OwnThread;
  open: "edit" | "delete" | null;
  onClose: () => void;
}) => {
  const [deleteError, setDeleteError] = useState("");
  const [isDeleting, startDelete] = useTransition();

  const close = () => {
    setDeleteError("");
    onClose();
  };

  /**
   * @brief Deletes the thread. Lets Next.js handle the redirect that may
   *   follow.
   */
  const confirmDelete = () =>
    startDelete(async () => {
      try {
        const { error } = await deleteThread(threadId, leaveOnDelete);
        if (error) setDeleteError(error);
      } catch (error) {
        unstable_rethrow(error);
        setDeleteError("The thread wasn't deleted. Try again.");
      }
    });

  return (
    <>
      <Dialog open={open === "edit"} onOpenChange={close}>
        <DialogContent>
          <DialogTitle>Edit thread</DialogTitle>
          <DialogDescription>
            You can edit for {EDIT_WINDOW_MINUTES} minutes after posting.
          </DialogDescription>
          <EditForm
            threadId={threadId}
            content={content}
            hasPhotos={hasPhotos}
            onDone={close}
          />
        </DialogContent>
      </Dialog>

      <AlertDialog open={open === "delete"} onOpenChange={close}>
        <AlertDialogContent>
          <AlertDialogTitle>Delete this thread?</AlertDialogTitle>
          <AlertDialogDescription>
            {hasReplies
              ? "All replies to it will be deleted too. This can't be undone."
              : "This can't be undone."}
          </AlertDialogDescription>
          {deleteError && (
            <p role="alert" className="mt-4 text-sm font-medium text-destructive">
              {deleteError}
            </p>
          )}
          <div className="mt-6 flex justify-end gap-2">
            <AlertDialogCancel asChild>
              <Button variant="ghost">Cancel</Button>
            </AlertDialogCancel>
            <Button
              variant="destructive"
              onClick={confirmDelete}
              disabled={isDeleting}
            >
              {isDeleting ? "Deleting…" : "Delete"}
            </Button>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

/** @brief Lets people save a thread, and edit or delete their own. */
const ThreadMenu = ({ threadId, saved, own }: ThreadMenuProps) => {
  const [open, setOpen] = useState<"edit" | "delete" | null>(null);
  const [failed, setFailed] = useState(false);
  const [isSaved, setSaved] = useOptimistic(saved);

  /** @brief Asks the server for the opposite of what is shown. */
  const toggleSaved = () =>
    startTransition(async () => {
      const next = !isSaved;
      setSaved(next);
      setFailed(false);
      try {
        await setThreadSaved(threadId, next);
      } catch {
        // The optimistic state rolls back on its own
        startTransition(() => setFailed(true));
      }
    });

  return (
    <>
      <span role="status" className="text-destructive">
        {failed && "Not saved. Try again"}
      </span>
      {isSaved && (
        <Bookmark
          role="img"
          aria-label="Saved"
          className="size-4 fill-primary text-primary"
        />
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Thread options"
            className="-my-2.5 -mr-3"
          >
            <Ellipsis aria-hidden className="size-5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onSelect={toggleSaved}>
            <Bookmark
              aria-hidden
              className={cn("size-4", isSaved && "fill-current")}
            />
            {isSaved ? "Remove from saved" : "Save"}
          </DropdownMenuItem>
          {own?.canEdit && (
            <DropdownMenuItem onSelect={() => setOpen("edit")}>
              <Pencil aria-hidden className="size-4" />
              Edit
            </DropdownMenuItem>
          )}
          {own && (
            <DropdownMenuItem
              className="text-destructive"
              onSelect={() => setOpen("delete")}
            >
              <Trash2 aria-hidden className="size-4" />
              Delete
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {own && (
        <OwnThreadDialogs
          threadId={threadId}
          own={own}
          open={open}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
};

export default ThreadMenu;
