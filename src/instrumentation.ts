/**
 * @file instrumentation.ts
 * @brief Startup check, called by Next.js itself.
 */

/**
 * @brief Prints a list of configuration problems when the server starts.
 *
 * Next.js calls it once per runtime. Only the Node.js one is of interest.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { configProblems } = await import("./lib/env");
  const problems = configProblems();
  if (problems.length > 0) {
    console.warn(
      `\nConfiguration problems (.env.local):\n${problems
        .map((problem) => `  - ${problem}`)
        .join("\n")}\n`,
    );
  }
}
