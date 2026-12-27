/**
 * @file page.tsx
 * @brief /sign-in: Clerk's form for signing in.
 */

import type { Metadata } from "next";
import { SignIn } from "@clerk/nextjs";

import { ClerkFormSkeleton, clerkForm } from "../../clerkForm";

/** @brief Page title. */
export const metadata: Metadata = { title: "Sign in" };

/**
 * @brief Shows Clerk's form. It also handles the addresses below /sign-in,
 *   such as a second factor.
 */
export default function Page() {
  return <SignIn appearance={clerkForm} fallback={<ClerkFormSkeleton />} />;
}
