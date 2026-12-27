/**
 * @file playwright.config.ts
 * @brief Configuration of the end-to-end tests.
 *
 * Starts e2e/server.mjs first. The outage tests run last and alone, because
 * they stop the database that all tests share.
 */

import { APP_URL } from "./e2e/urls";
import { defineConfig, devices } from "@playwright/test";

/**
 * @brief Playwright's settings: four tests at a time, and a trace and
 *   screenshot of every failure.
 */
export default defineConfig({
  testDir: "./e2e/tests",
  fullyParallel: true,
  workers: 4,
  maxFailures: 10,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  timeout: 30_000,
  expect: { timeout: 8_000 },
  use: {
    baseURL: APP_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "app",
      testIgnore: "outage.spec.ts",
      use: devices["Desktop Chrome"],
    },
    {
      name: "outage",
      testMatch: "outage.spec.ts",
      dependencies: ["app"],
      use: devices["Desktop Chrome"],
    },
  ],
  webServer: {
    command: "node e2e/server.mjs",
    url: APP_URL,
    timeout: 120_000,
    reuseExistingServer: false,
    gracefulShutdown: { signal: "SIGTERM", timeout: 10_000 },
  },
});
