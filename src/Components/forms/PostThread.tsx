/**
 * @file PostThread.tsx
 * @brief The form on the Create page.
 */

"use client";
import { useForm } from "react-hook-form";
import { useOrganization } from "@clerk/nextjs";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";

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
import { createThread } from "@/lib/actions/thread.actions";
import { threadValidation, type ThreadValues } from "@/lib/Validation/thread";
import MentionTextarea from "./MentionTextarea";
import { AddPhotosButton, PhotoPreviews } from "./PhotoPicker";
import { usePhotos } from "./usePhotos";

/** @brief Who is posting, and what is quoted. */
interface PostThreadProps {
  /** False when the server has no working upload token */
  photosEnabled: boolean;
  name: string;
  image: string;
  /** Mongo _id of the quoted thread, or null */
  quotedId: string | null;
  /** The quoted thread, shown below the text */
  children?: React.ReactNode;
}

/**
 * @brief Posts a new thread or a quote.
 *
 * It goes to the community selected in Clerk's switcher, or to the person's
 * own profile when none is.
 */
const PostThread = ({
  name,
  image,
  photosEnabled,
  quotedId,
  children,
}: PostThreadProps) => {
  const router = useRouter();
  const { organization } = useOrganization();
  const { photos, error: photoError, add, remove, upload } = usePhotos();
  const form = useForm({
    resolver: zodResolver(threadValidation(photos.length > 0)),
    defaultValues: { thread: "" },
  });
  const { isSubmitting } = form.formState;

  /**
   * @brief Uploads the photos, posts the thread and goes home.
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
    const { error } = await createThread(
      values.thread,
      refs,
      organization?.id ?? null,
      quotedId
    ).catch(() => ({ error: "Your thread wasn't posted. Try again." }));
    if (error) {
      form.setError("thread", { message: error });
      return;
    }
    router.push("/");
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)}>
        <div className="flex gap-3 px-4 pt-5 sm:px-5">
          <Avatar src={image} name={name} />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{name}</p>
            <FormField
              control={form.control}
              name="thread"
              render={({ field }) => (
                <FormItem className="mt-2">
                  <FormLabel className="sr-only">Thread text</FormLabel>
                  <FormControl>
                    <MentionTextarea
                      placeholder="What's on your mind?"
                      className="min-h-40"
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
            {children}
          </div>
        </div>
        <div className="flex items-center justify-between gap-4 px-4 py-4 sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <AddPhotosButton
              count={photos.length}
              enabled={photosEnabled}
              disabled={isSubmitting}
              onAdd={add}
            />
            <p className="truncate text-sm text-muted">
              Posting {organization ? `in ${organization.name}` : "as yourself"}
            </p>
          </div>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Posting…" : "Post"}
          </Button>
        </div>
      </form>
    </Form>
  );
};

export default PostThread;
