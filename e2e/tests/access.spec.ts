/**
 * @file access.spec.ts
 * @brief Tests who can see what: visitors, new accounts and people with a
 *   profile.
 */

import { expect, main, test, unique, visit } from "../fixtures";

for (const path of ["/create", "/activity", "/search", "/saved", "/profile/edit", "/onboarding", "/communities"]) {
  test(`signed out: ${path} asks to sign in`, async ({ open }) => {
    const page = await open(null);
    await page.goto(path);
    await expect(page).toHaveURL(/\/sign-in/);
  });
}

test("signed out: the feed is readable but not interactive", async ({
  open,
  data,
}) => {
  const thread = await data.thread(await data.user());
  const page = await open(null);
  await visit(page, "/?feed=following");
  await expect(
    page.getByRole("heading", { name: "Say more with Bobbin" })
  ).toBeVisible();
  const card = page.locator("article", { hasText: thread.text });
  await expect(card.getByRole("link", { name: /Sign in to like/ })).toBeVisible();
  await expect(card.getByRole("button", { name: "Thread options" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "For you" })).toHaveCount(0);
});

test("someone without a profile is sent to onboarding", async ({ open }) => {
  const page = await open({ id: unique("user_new").replace(" ", "_") });
  await page.goto("/create");
  await expect(page).toHaveURL(/\/onboarding/);
});

test("someone with a profile skips onboarding", async ({ open, data }) => {
  const page = await open(await data.user());
  await page.goto("/onboarding");
  await expect(page).toHaveURL(/\/$/);
});

test("logging out", async ({ open, data }) => {
  const page = await open(await data.user());
  await visit(page, "/");
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/sign-in/);
  await page.goto("/activity");
  await expect(page).toHaveURL(/\/sign-in/);
});

test("a thread or profile that doesn't exist", async ({ open, data }) => {
  const page = await open(await data.user());
  for (const path of [`/thread/${"0".repeat(24)}`, "/thread/nonsense", "/profile/nobody"]) {
    const response = await page.goto(path);
    expect(response!.status(), path).toBeLessThan(500);
    await expect(main(page).or(page.locator("body")).first()).toContainText(/not found|couldn't find|doesn't exist/i);
  }
});
