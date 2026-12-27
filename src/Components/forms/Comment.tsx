/**
 * @file Comment.tsx
 * @brief The reply form below a thread.
 */

"use client";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import Avatar from "@/Components/shared/Avatar";
import { Button } from "@/Components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/Components/ui/form";
import { addCommentToThread } from "@/lib/actions/thread.actions";
import { threadValidation, type ThreadValues } from "@/lib/Validation/thread";
import MentionTextarea from "./MentionTextarea";
import { AddPhotosButton, PhotoPreviews } from "./PhotoPicker";
import { usePhotos } from "./usePhotos";

/** @brief The thread to reply to, and who is replying. */
export interface CommentProps {
  /** False when the server has no working upload token */
  photosEnabled: boolean;
  /** Mongo _id of the thread */
  threadId: string;
  currentUserName: string;
  currentUserImg: string;
}

/** @brief Posts a reply, with text, photos or both. */
const Comment = ({
  threadId,
  currentUserName,
  currentUserImg,
  photosEnabled,
}: CommentProps) => {
  const { photos, error: photoError, add, remove, clear, upload } = usePhotos();
  const form = useForm({
    resolver: zodResolver(threadValidation(photos.length > 0)),
    defaultValues: { thread: "" },
  });
  const { isSubmitting } = form.formState;

  /**
   * @brief Uploads the photos, posts the reply and empties the form.
   *
   * If something fails, the text and photos stay for another try.
   *
   * @param values The checked values of the form.
   */
  const onSubmit = async (values: ThreadValues) => {
    const refs = await upload().catch(() => null);
    if (!refs) {
      form.setError("thread", {
        message: "Your photos didn't upload. Try again.",
      });
      return;
    }
    const { error } = await addCommentToThread(threadId, values.thread, refs).catch(() => ({ error: "Your reply wasn't posted. Try again." }));
    if (error) {
      form.setError("thread", { message: error });
      return;
    }
    form.reset();
    clear();
  };

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex items-start gap-3 px-4 py-4 sm:px-5"
      >
        <Avatar src={currentUserImg} name={currentUserName} />
        <div className="min-w-0 flex-1">
          <FormField
            control={form.control}
            name="thread"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="sr-only">Your reply</FormLabel>
                <FormControl>
                  <MentionTextarea
                    rows={1}
                    placeholder="Write a reply"
                    className="min-h-11 py-2.5 leading-normal"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <PhotoPreviews
            photos={photos}
            error={photoError}
            disabled={isSubmitting}
            onRemove={remove}
          />
          <div className="mt-2 flex items-center justify-between">
            <AddPhotosButton
              count={photos.length}
              enabled={photosEnabled}
              disabled={isSubmitting}
              onAdd={add}
            />
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Posting…" : "Reply"}
            </Button>
          </div>
        </div>
      </form>
    </Form>
  );
};

export default Comment;
