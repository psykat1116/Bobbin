/**
 * @file feed.spec.ts
 * @brief Tests the feed that grows while scrolling.
 */

import {
  card,
  expect,
  main,
  openThreadMenu,
  test,
  unique,
  visit,
} from "../fixtures";

test("the feed grows while scrolling and stays up to date", async ({
  open,
  data,
}) => {
  const author = await data.user("Tom");
  const viewer = await data.user("Maya", {
    following: [{ user: author._id, createdAt: new Date() }],
  });
  const threads: { text: string }[] = [];
  for (let i = 0; i < 70; i++) {
    threads.push(
      await data.thread(author, { text: unique(`No${i}`), minutesAgo: i + 1 })
    );
  }
  const page = await open(viewer);
  const articles = main(page).getByRole("article");
  await visit(page, "/?feed=following");
  await expect(articles).toHaveCount(30);

  await articles.last().scrollIntoViewIfNeeded();
  await expect(articles).toHaveCount(60);
  await expect(page).toHaveURL(/feed=following&show=60/);
  await articles.last().scrollIntoViewIfNeeded();
  await expect(articles).toHaveCount(70);
  await expect(page.getByRole("link", { name: "Show more" })).toHaveCount(0);
  const texts = await articles.allTextContents();
  threads.forEach((thread, i) => expect(texts[i]).toContain(thread.text));

  await test.step("a like on a late thread sticks", async () => {
    const like = card(page, threads[65].text).getByRole("button", {
      name: /^Like/,
    });
    await like.click();
    await page.waitForLoadState("networkidle");
    await expect(like).toHaveAttribute("aria-pressed", "true");
    await expect(articles).toHaveCount(70);
  });

  await test.step("going back returns to the same thread", async () => {
    await card(page, threads[65].text)
      .getByRole("link", { name: /^Reply/ })
      .click();
    await expect(page).toHaveURL(/\/thread\//);
    await page.goBack();
    await expect(articles).toHaveCount(70);
    await expect(card(page, threads[65].text)).toBeInViewport();
  });
});

test("the For you feed grows too, also for visitors", async ({
  open,
  data,
}) => {
  const author = await data.user("Tom");
  for (let i = 0; i < 31; i++) await data.thread(author);
  const page = await open(null);
  const articles = main(page).getByRole("article");
  await visit(page, "/");
  await expect(articles).toHaveCount(30);
  await articles.last().scrollIntoViewIfNeeded();
  await expect(page).toHaveURL(/\?show=60/);
  await expect(articles.nth(30)).toBeVisible();
});

test("a deleted thread disappears from a long feed", async ({ open, data }) => {
  const user = await data.user();
  const thread = await data.thread(user);
  const page = await open(user);
  await visit(page, "/?show=60");
  await openThreadMenu(page, thread.text, "Delete");
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(main(page).getByText(thread.text)).toHaveCount(0);
  await expect(page).toHaveURL(/show=60/);
});

test("a nonsense length is ignored", async ({ open }) => {
  const page = await open(null);
  for (const show of ["-5", "abc", "1e99", "0.5"]) {
    const response = await page.goto(`/?show=${show}`);
    expect(response!.status()).toBe(200);
    await expect(page.getByText("This page didn't load")).toHaveCount(0);
  }
});
