/**
 * @file threads.spec.ts
 * @brief Tests posting, replying, liking, editing and deleting.
 */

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
} from "../fixtures";

test("posting a thread", async ({ open, data }) => {
  const user = await data.user();
  const text = unique("Hello from the tests");
  const page = await open(user);
  await visit(page, "/create");
  await page.getByRole("button", { name: "Post" }).click();
  await expect(page.getByText("Minimum 3")).toBeVisible();

  await page.getByRole("textbox").fill(text);
  await page.getByRole("button", { name: "Post" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(card(page, text)).toContainText(user.name);
});

test("replying, and the author hearing about it", async ({ open, data }) => {
  const [author, replier] = await Promise.all([data.user(), data.user("Tom")]);
  const thread = await data.thread(author);
  const text = unique("A reply");
  const page = await open(replier);
  await visit(page, `/thread/${thread._id}`);
  await main(page).getByRole("textbox").fill(text);
  await page.getByRole("button", { name: "Reply", exact: true }).click();
  await expect(card(page, text)).toBeVisible();

  const authorPage = await open(author);
  await visit(authorPage, "/activity");
  await expect(main(authorPage)).toContainText(replier.name);
  await expect(main(authorPage)).toContainText("replied to you");
});

test("liking and unliking", async ({ open, data }) => {
  const [author, fan] = await Promise.all([data.user(), data.user("Tom")]);
  const thread = await data.thread(author);
  const likes = async () =>
    (await data.threads.findOne({ _id: thread._id }))!.likes.length;
  const page = await open(fan);
  await visit(page, "/");
  const like = card(page, thread.text).getByRole("button", { name: /^Like/ });

  await like.click();
  await expect(like).toHaveAttribute("aria-pressed", "true");
  await expect.poll(likes).toBe(1);

  const authorPage = await open(author);
  await visit(authorPage, "/activity");
  await expect(main(authorPage)).toContainText("liked your thread");

  await visit(page, "/");
  await expect(like).toHaveAttribute("aria-pressed", "true");
  await like.click();
  await expect(like).toHaveAttribute("aria-pressed", "false");
  await expect.poll(likes).toBe(0);
});

test("clicking like quickly counts once", async ({ open, data }) => {
  const thread = await data.thread(await data.user());
  const page = await open(await data.user("Tom"));
  await visit(page, "/");
  const like = card(page, thread.text).getByRole("button", { name: /^Like/ });
  for (let i = 0; i < 5; i++) await like.click();
  await page.waitForLoadState("networkidle");
  await expect(like).toHaveAttribute("aria-pressed", "true");
  const { likes } = (await data.threads.findOne({ _id: thread._id }))!;
  expect(likes).toHaveLength(1);
});

test("a failed like rolls back", async ({ open, data }) => {
  const thread = await data.thread(await data.user());
  const page = await open(await data.user("Tom"));
  await visit(page, "/");
  const like = card(page, thread.text).getByRole("button", { name: /^Like/ });
  await interceptAction(page, () => like.click());
  await expect(card(page, thread.text)).toContainText("Try again");
  await expect(like).toHaveAttribute("aria-pressed", "false");
});

test("editing your own thread", async ({ open, data }) => {
  const [author, stranger] = await Promise.all([data.user(), data.user("Tom")]);
  const thread = await data.thread(author);
  const read = async () =>
    (await data.threads.findOne({ _id: thread._id }))!.text;
  const edited = unique("Edited");
  const page = await open(author);
  await visit(page, "/");
  await openThreadMenu(page, thread.text, "Edit");
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox").fill(edited);
  const save = () => dialog.getByRole("button", { name: "Save" }).click();

  const call = await interceptAction(page, save);
  expect((await callAction(call, stranger)).text).toContain("only edit your own");
  expect((await callAction(call, null)).status, "signed out").toBe(500);
  expect(await read()).toBe(thread.text);

  await save();
  await expect(card(page, edited)).toContainText("Edited ·");
  expect(await read()).toBe(edited);

  await data.threads.updateOne(
    { _id: thread._id },
    { $set: { createdAt: new Date(Date.now() - 16 * 60_000) } }
  );
  expect((await callAction(call, author)).text).toContain("15 minutes");
  await visit(page, `/thread/${thread._id}`);
  await card(page, edited).getByRole("button", { name: "Thread options" }).click();
  await expect(page.getByRole("menuitem", { name: "Delete" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Edit" })).toHaveCount(0);
});

test("deleting a thread takes its replies with it", async ({ open, data }) => {
  const [author, other] = await Promise.all([data.user(), data.user("Tom")]);
  const thread = await data.thread(author);
  const reply = await data.thread(other, { parent: thread });
  const nested = await data.thread(author, { parent: reply });
  const ids = [thread._id, reply._id, nested._id];
  const left = () => data.threads.countDocuments({ _id: { $in: ids } });
  const page = await open(author);
  await visit(page, `/thread/${thread._id}`);
  await openThreadMenu(page, thread.text, "Delete");
  const confirm = () =>
    page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Delete" })
      .click();

  const call = await interceptAction(page, confirm);
  await expect(page.getByText("wasn't deleted")).toBeVisible();
  expect((await callAction(call, other)).text).toContain("only delete your own");
  expect((await callAction(call, null)).status, "signed out").toBe(500);
  const injected = [{ $ne: null }, ...call.args.slice(1)];
  expect((await callAction(call, author, injected)).status).toBe(500);
  expect(await left()).toBe(3);

  await confirm();
  await expect(page).toHaveURL(/\/$/);
  expect(await left()).toBe(0);
  expect((await data.users.findOne({ _id: author._id }))!.threads).toEqual([]);
});

test("deleting a reply returns to its parent", async ({ open, data }) => {
  const user = await data.user();
  const thread = await data.thread(user);
  const reply = await data.thread(user, { parent: thread });
  const page = await open(user);
  await visit(page, `/thread/${reply._id}`);
  await openThreadMenu(page, reply.text, "Delete");
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(page).toHaveURL(new RegExp(`/thread/${thread._id}`));
  await expect(card(page, thread.text)).toBeVisible();
  const parent = (await data.threads.findOne({ _id: thread._id }))!;
  expect(parent.children).toEqual([]);
});

test("other people's threads can only be saved", async ({ open, data }) => {
  const thread = await data.thread(await data.user());
  const page = await open(await data.user("Tom"));
  await visit(page, `/thread/${thread._id}`);
  await expect(card(page, thread.text)).toBeVisible();
  await page.getByRole("button", { name: "Thread options" }).click();
  await expect(page.getByRole("menuitem")).toHaveText(["Save"]);
});
