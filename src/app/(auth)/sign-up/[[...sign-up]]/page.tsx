/**
 * @file page.tsx
 * @brief /sign-up: Clerk's form for new accounts.
 */

import type { Metadata } from "next";
import { SignUp } from "@clerk/nextjs";

import { ClerkFormSkeleton, clerkForm } from "../../clerkForm";

/** @brief Page title. */
export const metadata: Metadata = { title: "Sign up" };

/**
 * @brief Shows Clerk's form. It also handles the addresses below /sign-up,
 *   such as verifying an email.
 */
export default function Page() {
  return <SignUp appearance={clerkForm} fallback={<ClerkFormSkeleton />} />;
}
