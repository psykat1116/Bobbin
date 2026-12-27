/**
 * @file AccountProfile.tsx
 * @brief The profile form, used for onboarding and for editing later.
 */

"use client";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ImagePlus } from "lucide-react";
import { useRouter } from "next/navigation";
import * as z from "zod";

import Avatar from "@/Components/shared/Avatar";
import { Button, buttonVariants } from "@/Components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/Components/ui/form";
import { Input } from "@/Components/ui/input";
import { Textarea } from "@/Components/ui/textarea";
import { updateUser } from "@/lib/actions/user.actions";
import { useUploadThing } from "@/lib/uploadthing";
import { cn } from "@/lib/utils";
import { userValidation } from "@/lib/Validation/user";

/** @brief What the form starts with, and what happens at the end. */
export interface AccountProfileProps {
  /** The values to start from */
  user: {
    username: string;
    name: string;
    bio: string;
    image: string;
  };
  /** Text on the submit button */
  btnTitle: string;
  /** Where to go once the profile is saved. */
  returnTo: string;
}

/** @brief Edits a profile, with a live preview of how others will see it. */
const AccountProfile = ({ user, btnTitle, returnTo }: AccountProfileProps) => {
  const router = useRouter();
  const [files, setFiles] = useState<File[]>([]);
  const { startUpload } = useUploadThing("media");
  const form = useForm({
    resolver: zodResolver(userValidation),
    defaultValues: {
      profile_photo: user.image,
      name: user.name,
      username: user.username,
      bio: user.bio,
    },
  });
  const { isSubmitting, errors } = form.formState;
  const [name, username, bio] = useWatch({
    control: form.control,
    name: ["name", "username", "bio"],
  });

  /**
   * @brief Uploads a new photo if there is one, then saves the profile.
   *
   * @param values The checked values of the form.
   */
  async function onSubmit(values: z.infer<typeof userValidation>) {
    let image = values.profile_photo;
    if (files.length > 0) {
      const uploaded = await startUpload(files).catch(() => undefined);
      if (!uploaded?.[0]) {
        form.setError("profile_photo", {
          message: "The photo didn't upload. Use an image under 4 MB.",
        });
        return;
      }
      image = uploaded[0].ufsUrl;
    }
    const { error } = await updateUser({
      ...values,
      profile_photo: image,
    }).catch(() => ({ error: "Your profile wasn't saved. Try again." }));
    if (error) {
      form.setError("root", { message: error });
      return;
    }
    router.push(returnTo);
  }

  /**
   * @brief Shows a picked photo in the preview. It is uploaded on submit.
   *
   * @param e The change of the file input.
   * @param fieldChange Stores the preview as the field's value.
   */
  const handleImage = (
    e: React.ChangeEvent<HTMLInputElement>,
    fieldChange: (value: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file?.type.startsWith("image/")) return;
    setFiles([file]);
    form.clearErrors("profile_photo");
    const fileReader = new FileReader();
    fileReader.onload = () => fieldChange(String(fileReader.result ?? ""));
    fileReader.readAsDataURL(file);
  };

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-6"
      >
        <FormField
          control={form.control}
          name="profile_photo"
          render={({ field }) => (
            <FormItem>
              <div className="rounded-2xl border bg-surface p-5">
                {/* The fields below say the same, so this is only visual */}
                <div aria-hidden className="flex items-start gap-4">
                  <Avatar src={field.value} name={name} size={72} />
                  <div className="min-w-0 flex-1 pt-1.5">
                    <p className="truncate text-lg font-bold tracking-tight">
                      {name.trim() || "Your name"}
                    </p>
                    <p className="truncate text-muted">
                      @{username.trim() || "username"}
                    </p>
                    {bio.trim() && (
                      <p className="mt-2 line-clamp-3 text-sm leading-relaxed whitespace-pre-line wrap-anywhere">
                        {bio}
                      </p>
                    )}
                  </div>
                </div>
                <FormControl>
                  <input
                    type="file"
                    accept="image/*"
                    className="peer sr-only"
                    onChange={(e) => handleImage(e, field.onChange)}
                  />
                </FormControl>
                <FormLabel
                  className={cn(
                    buttonVariants({ variant: "outline" }),
                    "mt-5 w-full outline-offset-2 outline-primary peer-focus-visible:outline-2"
                  )}
                >
                  <ImagePlus aria-hidden className="size-4" />
                  Choose a profile photo
                </FormLabel>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Name</FormLabel>
              <FormControl>
                <Input autoComplete="name" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="username"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Username</FormLabel>
              <FormControl>
                <Input autoComplete="username" autoCapitalize="none" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="bio"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Bio</FormLabel>
              <FormControl>
                <Textarea placeholder="A little about you" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        {errors.root && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {errors.root.message}
          </p>
        )}
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : btnTitle}
        </Button>
      </form>
    </Form>
  );
};

export default AccountProfile;
