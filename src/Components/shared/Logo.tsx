/**
 * @file Logo.tsx
 * @brief Bobbin's logo.
 *
 * The same drawing is in app/icon.svg, app/favicon.ico, app/apple-icon.png,
 * app/opengraph-image.png and public/logo.png.
 */

import { cn } from "@/lib/utils";

/**
 * @brief Draws a bobbin with its thread coming loose, on a rounded tile.
 *
 * Decorative: always rendered next to the name.
 *
 * @param props `className` sets the size, and can replace the colours: the
 *   background is the tile and the text colour is the bobbin.
 */
const Logo = ({ className }: { className?: string }) => (
  <svg
    aria-hidden
    viewBox="0 0 64 64"
    fill="none"
    stroke="currentColor"
    strokeWidth={6}
    strokeLinecap="round"
    className={cn(
      "size-9 shrink-0 rounded-[25%] bg-[#5a4be0] text-white",
      className,
    )}
  >
    <path d="M13 13H43M13 51H43M19 27L37 22M19 39L35 34.5C46 31.5 53 27 51 18" />
  </svg>
);

export default Logo;
