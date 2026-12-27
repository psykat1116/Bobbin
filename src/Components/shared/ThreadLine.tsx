/**
 * @file ThreadLine.tsx
 * @brief The looping thread that decorates the welcome banner and the sign-in
 *   pages.
 */

import { cn } from "@/lib/utils";

/** @brief Size, colours and cropping. */
interface ThreadLineProps {
  className?: string;
  /** Stroke colours of the two strands, as Tailwind classes. */
  front?: string;
  back?: string;
  /**
   * Show the whole drawing against the right edge instead of filling the box.
   */
  whole?: boolean;
}

/** @brief Draws the thread, which draws itself in. Decorative. */
const ThreadLine = ({
  className,
  front = "stroke-primary",
  back = "stroke-elevated",
  whole,
}: ThreadLineProps) => (
  <svg
    aria-hidden
    viewBox="0 0 280 380"
    preserveAspectRatio={whole ? "xMaxYMid meet" : "xMidYMid slice"}
    fill="none"
    strokeWidth={20}
    strokeLinecap="round"
    className={className}
  >
    <path
      pathLength={1}
      strokeDasharray={1}
      className={cn("animate-draw", back)}
      d="M300 40 C200 30 190 130 210 200 C230 280 150 330 60 400"
    />
    <path
      pathLength={1}
      strokeDasharray={1}
      className={cn("animate-draw", front)}
      d="M300 330 C210 370 40 330 40 200 C40 110 130 80 180 130 C230 185 180 260 125 235 C70 205 110 110 300 130"
    />
  </svg>
);

export default ThreadLine;
