/**
 * @file user.ts
 * @brief Rules for profiles, checked in the form and again on the server.
 */

import * as z from "zod";

/** @brief The fields of the profile form, with the messages people see. */
export const userValidation = z.object({
  profile_photo: z.url({ message: "Add a profile photo" }),
  name: z
    .string()
    .trim()
    .min(3, { message: "Minimum 3 Characters Needed" })
    .max(30, { message: "Maximum 30 Characters Allowed" })
    .nonempty(),
  username: z
    .string()
    .trim()
    .min(3, { message: "Minimum 3 Characters Needed" })
    .max(30, { message: "Maximum 30 Characters Allowed" })
    .nonempty(),
  bio: z
    .string()
    .trim()
    .min(3, { message: "Minimum 3 Characters Needed" })
    .max(1000, { message: "Maximum 1000 Characters Allowed" })
    .nonempty(),
});
