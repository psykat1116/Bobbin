/**
 * @file imageHosts.ts
 * @brief The hosts images may come from.
 */

/**
 * @brief Hosts next/image may load from.
 *
 * Used by next.config.ts, and to keep any other URL from reaching a component,
 * where it would break the whole page. "*." stands for exactly one subdomain.
 */
export const IMAGE_HOSTS = [
  "img.clerk.com",
  "images.clerk.dev",
  "uploadthing.com",
  "placehold.co",
  "utfs.io",
  "*.ufs.sh",
];

/**
 * @brief Checks whether next/image can show a URL.
 *
 * @param value Any text, for example a profile photo from the database.
 * @returns True for an https URL on one of the {@link IMAGE_HOSTS}.
 */
export function isAllowedImage(value: string) {
  if (!URL.canParse(value)) return false;
  const { protocol, hostname } = new URL(value);
  return (
    protocol === "https:" &&
    IMAGE_HOSTS.some((host) =>
      host.startsWith("*.")
        ? hostname.split(".").slice(1).join(".") === host.slice(2)
        : hostname === host
    )
  );
}
