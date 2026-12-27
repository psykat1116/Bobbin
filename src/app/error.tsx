/**
 * @file error.tsx
 * @brief Shown when a page fails to load.
 */

"use client";
import { useTransition } from "react";
import { TriangleAlert } from "lucide-react";

import { Button } from "@/Components/ui/button";
import EmptyState from "@/Components/shared/EmptyState";

/**
 * @brief Says that something went wrong and offers another try.
 *
 * @param props `retry` comes from Next.js and loads the page again.
 */
export default function ErrorPage({ retry }: { retry: () => void }) {
  const [isRetrying, startRetry] = useTransition();
  return (
    <EmptyState
      icon={TriangleAlert}
      title="This page didn't load"
      description="Something went wrong on our side. Try again in a moment."
    >
      <Button disabled={isRetrying} onClick={() => startRetry(() => retry())}>
        {isRetrying ? "Trying…" : "Try again"}
      </Button>
    </EmptyState>
  );
}
