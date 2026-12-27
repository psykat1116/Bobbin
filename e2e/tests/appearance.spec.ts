/**
 * @file appearance.spec.ts
 * @brief Tests the theme switcher, and that no page scrolls sideways.
 */

import type { Page } from "@playwright/test";

import { expect, test, visit } from "../fixtures";

/** @brief Page background of the light theme. */
const LIGHT = "rgb(255, 255, 255)";
/** @brief Page background of the dark theme. */
const DARK = "rgb(10, 10, 12)";

/** @brief Chooses a theme from the menu. */
const pickTheme = async (page: Page, name: string) => {
  await page.getByRole("button", { name: "Theme" }).click();
  await page.getByRole("menuitemradio", { name }).click();
};

test("the theme follows the device until one is chosen", async ({
  open,
  data,
}) => {
  const page = await open(await data.user(), { colorScheme: "light" });
  const body = page.locator("body");
  await visit(page, "/");
  await expect(body).toHaveCSS("background-color", LIGHT);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(body).toHaveCSS("background-color", DARK);

  await pickTheme(page, "Light");
  await expect(body).toHaveCSS("background-color", LIGHT);
  await visit(page, "/search");
  await expect(body).toHaveCSS("background-color", LIGHT);

  await pickTheme(page, "System");
  await expect(body).toHaveCSS("background-color", DARK);
});

test("a saved theme doesn't flash, and reaches other tabs", async ({ open }) => {
  const page = await open(null, { colorScheme: "dark" });
  await visit(page, "/");
  const other = await page.context().newPage();
  await visit(other, "/sign-in");
  await pickTheme(page, "Light");
  await expect(other.locator("body")).toHaveCSS("background-color", LIGHT);

  // Records the colour of every frame from the very first one
  await page.addInitScript(() => {
    const seen: string[] = ((window as any).seen = []);
    const look = () => {
      if (document.body) seen.push(getComputedStyle(document.body).backgroundColor);
      if (seen.length < 30) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await page.reload();
  await page.waitForFunction(() => (window as any).seen.length >= 30);
  const seen = await page.evaluate(() => (window as any).seen);
  expect([...new Set(seen)]).toEqual([LIGHT]);
});

for (const width of [320, 375, 768, 1280]) {
  test(`nothing scrolls sideways at ${width}px`, async ({ open, data }) => {
    const user = await data.user("Bartholomew");
    const community = await data.community([user]);
    const thread = await data.thread(user, {
      text: `https://example.com/${"averylongunbrokenpath".repeat(8)}`,
    });
    const topic = "averylongtopicwithoutanybreaks_andmoreofit";
    await data.thread(user, {
      text: `#${topic}`,
      topics: [topic],
      saves: [{ user: user._id, createdAt: new Date() }],
    });
    const page = await open(user, { viewport: { width, height: 800 } });
    for (const path of [
      "/",
      "/search",
      "/search?type=threads",
      "/saved",
      `/topics/${topic}`,
      `/topics/no${topic}`,
      "/create",
      "/activity",
      "/communities",
      `/communities/${community.id}`,
      `/profile/${user.id}`,
      "/profile/edit",
      `/thread/${thread._id}`,
      "/sign-in",
    ]) {
      await visit(page, path);
      await page.waitForLoadState("networkidle");
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
  });
}
