/**
 * @file not-found.tsx
 * @brief Shown for addresses and records that don't exist.
 */

import Link from "next/link";
import { SearchX } from "lucide-react";

import EmptyState from "@/Components/shared/EmptyState";
import { Button } from "@/Components/ui/button";

/** @brief Says so, and links home. */
export default function NotFound() {
  return (
    <EmptyState
      icon={SearchX}
      title="Page not found"
      description="It may have been removed, or the link is wrong."
    >
      <Button asChild>
        <Link href="/">Go to home</Link>
      </Button>
    </EmptyState>
  );
}
