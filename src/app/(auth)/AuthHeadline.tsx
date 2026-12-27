/**
 * @file AuthHeadline.tsx
 * @brief The headline next to the sign-in, sign-up and onboarding forms.
 */

"use client";
import { useSelectedLayoutSegment } from "next/navigation";

/** @brief One headline per page, by the first part of its address. */
const headlines: Record<string, string> = {
  "sign-in": "Pick up where the thread left off.",
  "sign-up": "Every conversation starts with a thread.",
  onboarding: "Put a face to your threads.",
};

/**
 * @brief Shows the headline for the current page.
 *
 * Desktop only: phones need the space for the form.
 */
const AuthHeadline = () => {
  const segment = useSelectedLayoutSegment();
  return (
    <p className="hidden max-w-lg px-12 pt-8 pb-12 text-4xl leading-[1.1] font-bold tracking-tight text-balance lg:block xl:text-5xl">
      {headlines[segment ?? ""]}
    </p>
  );
};

export default AuthHeadline;
