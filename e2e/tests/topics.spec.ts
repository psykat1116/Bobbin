/**
 * @file topics.spec.ts
 * @brief Tests "#topics": links, topic pages and popular topics.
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

/** @brief Makes a topic no other test uses. */
const uniqueTopic = (text: string) => unique(text).replace(" ", "");

test("a topic links to everything about it", async ({ open, data }) => {
  const topic = uniqueTopic("Café");
  const [author, other] = await Promise.all([data.user(), data.user("Tom")]);
  const elsewhere = await data.thread(other, {
    text: `Also about #${topic}`,
    topics: [topic.toLowerCase()],
    minutesAgo: 5,
  });
  const text = `Best #${topic.toUpperCase()}, not example.com/#menu or #1`;
  const page = await open(author);
  await visit(page, "/create");
  await page.getByRole("textbox").fill(text);
  await page.getByRole("button", { name: "Post" }).click();
  const links = card(page, text).getByRole("link", { name: /^#/ });
  await expect(links).toHaveCount(1);
  await links.click();

  await expect(
    page.getByRole("heading", { name: `#${topic.toLowerCase()}` })
  ).toBeVisible();
  const articles = main(page).getByRole("article");
  await expect(articles).toHaveCount(2);
  await expect(articles.last()).toContainText(elsewhere.text);
  const { topics } = (await data.threads.findOne({ text }))!;
  expect(topics).toEqual([topic.toLowerCase()]);

  // Without an account it can be read too
  const visitor = await open(null);
  await visit(visitor, new URL(page.url()).pathname);
  await expect(main(visitor).getByRole("article")).toHaveCount(2);
});

test("editing and replying update the topics", async ({ open, data }) => {
  const [before, after] = [uniqueTopic("before"), uniqueTopic("after")];
  const user = await data.user();
  const thread = await data.thread(user, {
    text: `About #${before}`,
    topics: [before],
  });
  const page = await open(user);
  await visit(page, `/thread/${thread._id}`);
  await openThreadMenu(page, thread.text, "Edit");
  await page.getByRole("dialog").getByRole("textbox").fill(`About #${after}`);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(card(page, after)).toBeVisible();
  await main(page).getByRole("textbox").fill(`More #${after}`);
  await page.getByRole("button", { name: "Reply", exact: true }).click();
  await expect(card(page, `More #${after}`)).toBeVisible();

  await visit(page, `/topics/${before}`);
  await expect(main(page)).toContainText("No threads about this yet");
  await visit(page, `/topics/${after.toUpperCase()}`);
  await expect(main(page).getByRole("article")).toHaveCount(2);
});

test("popular topics count people, not threads", async ({ open, data }) => {
  const [loud, liked, old] = ["loud", "liked", "old"].map(uniqueTopic);
  const people = await Promise.all(
    Array.from({ length: 6 }, () => data.user("Tom"))
  );
  for (let i = 0; i < 9; i++) {
    await data.thread(people[0], { topics: [loud] });
  }
  for (const person of people) {
    await data.thread(person, { topics: [liked] });
    await data.thread(person, { topics: [old], minutesAgo: 8 * 24 * 60 });
  }
  const page = await open(await data.user());
  await visit(page, "/search?type=threads");
  const topics = main(page).getByRole("listitem");
  await expect(topics.first()).toHaveText(`#${liked}6 people`);
  await expect(main(page)).not.toContainText(old);
  const sidebar = page.getByRole("complementary", { name: "Suggestions" });
  await expect(sidebar.getByRole("link", { name: `#${liked}` })).toBeVisible();
});

test("an address that can't be a topic", async ({ open }) => {
  const page = await open(null);
  for (const path of ["/topics/1", "/topics/a%20b", "/topics/a%24b"]) {
    await page.goto(path);
    await expect(main(page)).toContainText("Page not found");
  }
});
