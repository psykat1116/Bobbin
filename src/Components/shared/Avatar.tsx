/**
 * @file Avatar.tsx
 * @brief Round picture of a person or community.
 */

import Image from "next/image";

import { isAllowedImage } from "@/lib/imageHosts";
import { cn } from "@/lib/utils";

/** @brief The picture and how to show it. */
interface AvatarProps {
  /** Missing or from an unknown host: the initial is shown instead */
  src?: string | null;
  name?: string | null;
  /** Width and height in pixels */
  size?: number;
  className?: string;
}

/**
 * @brief Shows a picture, or the first letter of the name.
 *
 * Decorative: always rendered next to, or labelled by, the person's name.
 */
const Avatar = ({ src, name, size = 40, className }: AvatarProps) => (
  <span
    aria-hidden
    className={cn(
      "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-elevated font-semibold text-primary",
      className
    )}
    style={{ width: size, height: size, fontSize: size * 0.4 }}
  >
    {src && (src.startsWith("data:image/") || isAllowedImage(src)) ? (
      <Image
        src={src}
        alt=""
        width={size}
        height={size}
        className="size-full object-cover"
      />
    ) : (
      (name?.trim()[0] ?? "?").toUpperCase()
    )}
  </span>
);

export default Avatar;
