/**
 * @file env.ts
 * @brief Checks the environment variables and explains what is wrong with
 *   them.
 */

import "server-only";

/**
 * @brief Checks whether photo uploads can work with the current token.
 *
 * Only looks at the token's form. It doesn't contact UploadThing.
 *
 * @returns What is wrong and how to fix it, or null when the token looks
 *   right.
 */
export function uploadProblem(): string | null {
  const token = process.env.UPLOADTHING_TOKEN;
  const fix = "Copy the V7 token from UploadThing, under API Keys.";
  if (!token) return `UPLOADTHING_TOKEN is not set. ${fix}`;
  if (token.startsWith("sk_")) {
    return `UPLOADTHING_TOKEN is an older secret key. ${fix}`;
  }
  try {
    const { apiKey, appId, regions } = JSON.parse(
      Buffer.from(token, "base64").toString(),
    );
    if (apiKey && appId && regions?.length) return null;
  } catch {
    // Not a token at all
  }
  
  return `UPLOADTHING_TOKEN is not a valid token. ${fix}`;
}

/**
 * @brief The public address of the site, for links and pictures in previews on
 *   other sites.
 *
 * @returns SITE_URL, or undefined when it is missing or not an address. Next.js
 *   then uses the address Vercel provides, or localhost.
 */
export function siteUrl(): URL | undefined {
  const url = process.env.SITE_URL;
  return url && URL.canParse(url) ? new URL(url) : undefined;
}

/**
 * @brief Collects everything wrong with the configuration.
 *
 * @returns One sentence per problem, saying what to do. Empty when all is
 *   well.
 */
export function configProblems(): string[] {
  const required = {
    MONGODB_URL: "Pages can't load without the database.",
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "Signing in won't work.",
    CLERK_SECRET_KEY: "Signing in won't work.",
    NEXT_CLERK_WEBHOOK_SECRET:
      "Changes made to communities in Clerk won't reach the app.",
  };
  const problems = Object.entries(required)
    .filter(([name]) => !process.env[name])
    .map(([name, effect]) => `${name} is not set. ${effect}`);
  if (process.env.SITE_URL && !siteUrl()) {
    problems.push(
      "SITE_URL is not an address. Write it like https://example.com."
    );
  }
  const upload = uploadProblem();
  return upload ? [...problems, `${upload} Photo uploads are off.`] : problems;
}
