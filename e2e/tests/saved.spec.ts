/**
 * @file saved.spec.ts
 * @brief Tests the private list of saved threads.
 */

import {
  callAction,
  card,
  expect,
  interceptAction,
  main,
  openThreadMenu,
  test,
  visit,
} from "../fixtures";

test("saving a thread and removing it", async ({ open, data }) => {
  const [author, reader] = await Promise.all([data.user("Tom"), data.user()]);
  const first = await data.thread(author);
  const second = await data.thread(author);
  const page = await open(reader);
  // Saved in this order, so the older thread comes first in the list
  for (const thread of [second, first]) {
    await visit(page, `/thread/${thread._id}`);
    await openThreadMenu(page, thread.text, "Save");
    await expect(
      card(page, thread.text).getByRole("img", { name: "Saved" })
    ).toBeVisible();
    await expect
      .poll(async () => (await data.threads.findOne({ _id: thread._id }))!.saves)
      .toHaveLength(1);
  }

  await page.getByRole("link", { name: "Saved", exact: true }).click();
  const articles = main(page).getByRole("article");
  await expect(articles).toHaveCount(2);
  await expect(articles.first()).toContainText(first.text);

  await openThreadMenu(page, first.text, "Remove from saved");
  await expect(articles).toHaveCount(1);
  await expect(articles).toContainText(second.text);
});

test("nobody else learns that a thread was saved", async ({ open, data }) => {
  const reader = await data.user();
  // Followed, so the sidebar doesn't suggest the reader
  const author = await data.user("Tom", {
    following: [{ user: reader._id, createdAt: new Date() }],
  });
  const thread = await data.thread(author, {
    saves: [{ user: reader._id, createdAt: new Date() }],
  });
  const page = await open(author);
  await visit(page, "/activity");
  await expect(main(page)).toContainText("No activity yet");
  const response = await page.goto(`/thread/${thread._id}`);
  expect(await response!.text()).not.toContain(String(reader._id));
  await expect(card(page, thread.text)).toBeVisible();
  await expect(page.getByRole("img", { name: "Saved" })).toHaveCount(0);
  await visit(page, "/saved");
  await expect(main(page)).toContainText("Nothing saved yet");
});

test("saving fails visibly and refuses bad calls", async ({ open, data }) => {
  const [author, reader] = await Promise.all([data.user("Tom"), data.user()]);
  const thread = await data.thread(author);
  const page = await open(reader);
  await visit(page, `/thread/${thread._id}`);
  const call = await interceptAction(page, () =>
    openThreadMenu(page, thread.text, "Save")
  );
  await expect(card(page, thread.text)).toContainText("Not saved. Try again");
  await expect(page.getByRole("img", { name: "Saved" })).toHaveCount(0);

  expect((await callAction(call, null)).status, "signed out").toBe(500);
  expect((await callAction(call, reader, [{ $ne: null }, true])).status).toBe(500);
  await callAction(call, reader);
  await callAction(call, reader);
  const { saves } = (await data.threads.findOne({ _id: thread._id }))!;
  expect(saves).toHaveLength(1);
});

test("the list is reachable on a phone", async ({ open, data }) => {
  const user = await data.user();
  const page = await open(user, { viewport: { width: 320, height: 700 } });
  await visit(page, `/profile/${user.id}`);
  await main(page).getByRole("link", { name: "Saved" }).click();
  await expect(main(page)).toContainText("Nothing saved yet");
});
