/**
 * @file layout.tsx
 * @brief The outermost layout: fonts, theme, metadata and the Clerk session.
 */

import { Inter } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata, Viewport } from "next";

import "./globals.css";
import { siteUrl } from "@/lib/env";
import { themeScript } from "@/lib/theme";

/** @brief The app's font, served from its own domain. */
const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

/**
 * @brief Default title and description, and how shared links look elsewhere.
 *
 * Pages put their own title in front, and previews use it too. The picture is
 * opengraph-image.png in this folder. A page that sets `openGraph` itself
 * replaces all of it, so set only `title` and `description`.
 */
export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: { default: "Bobbin", template: "%s | Bobbin" },
  description: "Post a thought, follow the replies, and find communities worth talking to.",
  openGraph: { type: "website", siteName: "Bobbin", locale: "en_US" },
  twitter: { card: "summary_large_image" },
};

/**
 * @brief Browser colours for both themes, and use of the whole screen on
 *   phones.
 */
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0c" },
  ],
  viewportFit: "cover",
};

/** @brief Wraps every page. */
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <ClerkProvider
          signInFallbackRedirectUrl="/onboarding"
          signUpFallbackRedirectUrl="/onboarding"
          appearance={{
            // The app's own colours, so Clerk follows the theme too
            variables: {
              colorPrimary: "var(--color-primary)",
              colorPrimaryForeground: "var(--color-on-primary)",
              colorBackground: "var(--color-surface)",
              colorForeground: "var(--color-foreground)",
              colorMutedForeground: "var(--color-muted)",
              colorNeutral: "var(--color-foreground)",
              colorInput: "var(--color-elevated)",
              colorInputForeground: "var(--color-foreground)",
              colorDanger: "var(--color-destructive)",
              fontFamily: "var(--font-inter), sans-serif",
            },
          }}
        >
          {children}
        </ClerkProvider>
      </body>
    </html>
  );
}
