/**
 * @file reposts.spec.ts
 * @brief Tests reposts and quotes.
 */

import type { Page } from "@playwright/test";

import {
  callAction,
  card,
  expect,
  interceptAction,
  main,
  openThreadMenu,
  test,
  unique,
  visit,
  type TestUser,
} from "../fixtures";

/** @brief Fields for a user who follows these people. */
const following = (...people: TestUser[]) => ({
  following: people.map((person) => ({
    user: person._id,
    createdAt: new Date(),
  })),
});

/** @brief Finds the repost button of a thread. */
const repostButton = (page: Page, text: string) =>
  card(page, text).getByRole("button", { name: /^Repost/ });
/** @brief Picks an item from the repost menu of a thread. */
const choose = async (page: Page, text: string, item: string) => {
  await repostButton(page, text).click();
  await page.getByRole("menuitem", { name: item, exact: true }).click();
};

test("a repost reaches followers and the author", async ({ open, data }) => {
  const [author, reposter] = await Promise.all([data.user(), data.user("Tom")]);
  const follower = await data.user("Ines", following(reposter));
  const thread = await data.thread(author, { minutesAgo: 60 });
  await data.thread(reposter, { text: unique("Newer"), minutesAgo: 30 });
  const reposts = async () =>
    (await data.threads.findOne({ _id: thread._id }))!.reposts;

  const page = await open(reposter);
  await visit(page, `/thread/${thread._id}`);
  await choose(page, thread.text, "Repost");
  await expect(repostButton(page, thread.text)).toHaveAccessibleName(
    "Repost, 1 so far, reposted by you"
  );
  await expect.poll(reposts).toHaveLength(1);
  await visit(page, `/profile/${reposter.id}`);
  await page.getByRole("tab", { name: "Reposts" }).click();
  await expect(card(page, thread.text)).toBeVisible();

  const followerPage = await open(follower);
  await visit(followerPage, "/?feed=following");
  // Placed by when it was reposted, not by when it was written
  const first = main(followerPage).getByRole("article").first();
  await expect(first).toContainText(`${reposter.name} reposted`);
  await expect(first).toContainText(thread.text);
  await expect(main(followerPage).getByRole("article")).toHaveCount(2);

  const authorPage = await open(author);
  await visit(authorPage, "/activity");
  await expect(main(authorPage)).toContainText(
    `${reposter.name} reposted your thread`
  );

  await visit(page, `/thread/${thread._id}`);
  await choose(page, thread.text, "Remove repost");
  await expect.poll(reposts).toHaveLength(0);
  await visit(followerPage, "/?feed=following");
  await expect(main(followerPage).getByRole("article")).toHaveCount(1);
});

test("a thread shows once, however many people repost it", async ({
  open,
  data,
}) => {
  const [author, one, two] = await Promise.all([
    data.user(),
    data.user("Tom"),
    data.user("Ines"),
  ]);
  const at = (minutes: number) => new Date(Date.now() - minutes * 60_000);
  const thread = await data.thread(author, {
    minutesAgo: 60,
    reposts: [
      { user: one._id, createdAt: at(10) },
      { user: two._id, createdAt: at(5) },
    ],
  });
  const page = await open(await data.user("Kwame", following(author, one, two)));
  await visit(page, "/?feed=following");
  await expect(main(page).getByRole("article")).toHaveCount(1);
  await expect(card(page, thread.text)).toContainText(`${two.name} reposted`);
});

test("quoting a thread", async ({ open, data }) => {
  const [author, quoter] = await Promise.all([data.user(), data.user("Tom")]);
  const thread = await data.thread(author);
  const text = unique("My take");
  const page = await open(quoter);
  await visit(page, `/thread/${thread._id}`);
  await choose(page, thread.text, "Quote");
  await expect(main(page).getByRole("heading", { name: "Quote" })).toBeVisible();
  const quoted = page.getByRole("link", {
    name: `Quoted thread by ${author.name}`,
  });
  await expect(quoted).toContainText(thread.text);
  await page.getByRole("textbox").fill(text);
  await page.getByRole("button", { name: "Post" }).click();
  await expect(page).toHaveURL(/\/$/);

  const authorPage = await open(author);
  await visit(authorPage, "/activity");
  await expect(main(authorPage)).toContainText(
    `${quoter.name} quoted your thread`
  );
  await visit(authorPage, `/thread/${thread._id}`);
  await openThreadMenu(authorPage, thread.text, "Delete");
  await authorPage
    .getByRole("alertdialog")
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(authorPage).toHaveURL(/\/$/);

  // The quote survives and says what happened
  await visit(page, `/profile/${quoter.id}`);
  await expect(card(page, text)).toContainText("This thread was deleted.");
  await page.goto(`/create?quote=${thread._id}`);
  await expect(page.getByRole("button", { name: "Post" })).toHaveCount(0);
});

test("a plain thread doesn't claim to quote a deleted one", async ({
  open,
  data,
}) => {
  const user = await data.user();
  const text = unique("Plain");
  const page = await open(user);
  await visit(page, "/create");
  await page.getByRole("textbox").fill(text);
  await page.getByRole("button", { name: "Post" }).click();
  await expect(card(page, text)).toBeVisible();
  await expect(card(page, text)).not.toContainText("deleted");
});

test("the repost and quote actions refuse bad calls", async ({
  open,
  data,
}) => {
  const user = await data.user("Tom");
  const thread = await data.thread(await data.user());
  const page = await open(user);
  await visit(page, `/thread/${thread._id}`);
  const call = await interceptAction(page, () =>
    choose(page, thread.text, "Repost")
  );
  await expect(card(page, thread.text)).toContainText("Try again");
  expect((await callAction(call, null)).status, "signed out").toBe(500);
  expect(
    (await callAction(call, user, [{ $ne: null }, true])).status,
    "query object"
  ).toBe(500);
  await Promise.all([1, 2, 3, 4].map(() => callAction(call, user)));
  const { reposts } = (await data.threads.findOne({ _id: thread._id }))!;
  expect(reposts).toHaveLength(1);

  await visit(page, `/create?quote=${thread._id}`);
  await page.getByRole("textbox").fill(unique("Quote"));
  const post = await interceptAction(page, () =>
    page.getByRole("button", { name: "Post" }).click()
  );
  const withoutQuote = post.args.slice(0, 3);
  expect(
    (await callAction(post, user, [...withoutQuote, "0".repeat(24)])).text
  ).toContain("was deleted");
  expect(
    (await callAction(post, user, [...withoutQuote, { $ne: null }])).status
  ).toBe(500);
});
