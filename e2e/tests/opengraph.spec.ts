/**
 * @file opengraph.spec.ts
 * @brief Tests what other sites show when someone shares a link.
 */

import type { Page } from "@playwright/test";
import { expect, test, visit } from "../fixtures";
import { SITE_URL } from "../urls";

/** @brief Reads a meta tag by its property or name. */
const meta = (page: Page, name: string) =>
  page
    .locator(`meta[property="${name}"], meta[name="${name}"]`)
    .first()
    .getAttribute("content");

test("the home page has a title, text and picture", async ({ open }) => {
  const page = await open(null);
  await visit(page, "/");
  expect(await meta(page, "og:title")).toBe("Bobbin");
  expect(await meta(page, "og:site_name")).toBe("Bobbin");
  expect(await meta(page, "og:type")).toBe("website");
  expect(await meta(page, "og:description")).toContain("Post a thought");
  expect(await meta(page, "twitter:card")).toBe("summary_large_image");
  expect(await meta(page, "og:image:width")).toBe("1200");
  expect(await meta(page, "og:image:height")).toBe("630");
  expect(await meta(page, "og:image:alt")).toContain("Say more");

  // Other sites need the public address, and a picture without signing in
  const image = new URL((await meta(page, "og:image"))!);
  expect(image.origin).toBe(SITE_URL);
  expect(await meta(page, "twitter:image")).toContain(SITE_URL);
  const response = await page.request.get(image.pathname + image.search);
  expect(response.headers()["content-type"]).toBe("image/png");
  const picture = await response.body();
  expect([picture.readUInt32BE(16), picture.readUInt32BE(20)]).toEqual([
    1200, 630,
  ]);
});

test("a topic has its own title and address", async ({ open }) => {
  const page = await open(null);
  await visit(page, "/topics/Maps");
  expect(await meta(page, "og:title")).toBe("#maps | Bobbin");
  expect(await meta(page, "og:description")).toContain("#maps");
  expect(await meta(page, "og:site_name")).toBe("Bobbin");
  expect(await meta(page, "og:image")).toContain(SITE_URL);
  await expect(page.locator("link[rel=canonical]")).toHaveAttribute(
    "href",
    `${SITE_URL}/topics/maps`
  );
});
