/**
 * @file next.config.ts
 * @brief Next.js configuration.
 */

import type { NextConfig } from "next";
import { IMAGE_HOSTS } from "./src/lib/imageHosts";

/**
 * @brief Leaves Mongoose out of the bundle, and allows images from the app's
 *   image hosts.
 */
const nextConfig: NextConfig = {
  serverExternalPackages: ["mongoose"],
  images: {
    remotePatterns: IMAGE_HOSTS.map((hostname) => ({
      protocol: "https" as const,
      hostname,
    })),
  },
};

export default nextConfig;
