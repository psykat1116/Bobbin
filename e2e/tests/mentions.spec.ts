/**
 * @file mentions.spec.ts
 * @brief Tests mentions: suggestions, links, notifications and the Tagged tab.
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
import { APP_URL } from "../urls";

test("mentioning someone with the suggestions", async ({ open, data }) => {
  const [author, mentioned] = await Promise.all([
    data.user(),
    data.user("Kwame"),
  ]);
  const start = unique("Ask");
  const page = await open(author);
  await visit(page, "/create");
  const box = page.getByRole("textbox");
  await box.pressSequentially(`${start} @${mentioned.username.slice(0, -2)}`);
  const option = page.getByRole("option", { name: mentioned.name });
  await expect(option).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Enter");
  await expect(box).toHaveValue(`${start} @${mentioned.username} `);
  await expect(option).toHaveCount(0);
  await page.keyboard.type("about it.");
  await expect(box).toHaveValue(`${start} @${mentioned.username} about it.`);
  await page.getByRole("button", { name: "Post" }).click();

  await card(page, start)
    .getByRole("link", { name: `@${mentioned.username}` })
    .click();
  await expect(page).toHaveURL(new RegExp(`/profile/${mentioned.id}`));
  await page.locator("html[data-ready]").waitFor();
  await page.getByRole("tab", { name: "Tagged" }).click();
  await expect(card(page, start)).toBeVisible();

  const mentionedPage = await open(mentioned);
  await visit(mentionedPage, "/activity");
  await expect(main(mentionedPage)).toContainText(
    `${author.name} mentioned you`
  );
});

test("picking a suggestion by click, or dismissing them", async ({
  open,
  data,
}) => {
  const other = await data.user("Kwame");
  const thread = await data.thread(other);
  const page = await open(await data.user());
  await visit(page, `/thread/${thread._id}`);
  const box = main(page).getByRole("textbox");
  await box.pressSequentially(`Hey @${other.username.slice(0, -1)}`);
  await page.getByRole("option", { name: other.name }).click();
  await expect(box).toHaveValue(`Hey @${other.username} `);
  await box.pressSequentially(`@${other.username.slice(0, -1)}`);
  await expect(page.getByRole("option")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("option")).toHaveCount(0);
});

test("only real people become links", async ({ open, data }) => {
  const user = await data.user();
  const text = `${unique("Mail")} me@${user.username} or @nobody_here_${Date.now()}, @${user.username.toUpperCase()}.`;
  const page = await open(user);
  await visit(page, "/create");
  await page.getByRole("textbox").fill(text);
  await page.getByRole("button", { name: "Post" }).click();
  await expect(page).toHaveURL(/\/$/);
  const mention = card(page, text).getByRole("link", { name: /^@/ });
  await expect(mention).toHaveCount(1);
  await expect(mention).toHaveText(`@${user.username.toUpperCase()}`);
});

test("editing changes who is mentioned", async ({ open, data }) => {
  const [author, first, second] = await Promise.all([
    data.user(),
    data.user("Tom"),
    data.user("Ines"),
  ]);
  const start = unique("Thanks");
  const thread = await data.thread(author, {
    text: `${start} @${first.username}`,
    mentions: [{ user: first._id, username: first.username }],
  });
  const page = await open(author);
  await visit(page, "/");
  await openThreadMenu(page, start, "Edit");
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox").fill(`${start} @${second.username}`);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toHaveCount(0);
  const { mentions } = (await data.threads.findOne({ _id: thread._id }))!;
  expect(mentions.map(({ user }: any) => String(user))).toEqual([
    String(second._id),
  ]);
});

test("a reply that mentions you is one notification", async ({
  open,
  data,
}) => {
  const [author, replier] = await Promise.all([data.user(), data.user("Tom")]);
  const thread = await data.thread(author);
  await data.thread(replier, {
    parent: thread,
    mentions: [{ user: author._id, username: author.username }],
  });
  const page = await open(author);
  await visit(page, "/activity");
  await expect(main(page)).toContainText("replied to you");
  await expect(main(page)).not.toContainText("mentioned you");
});

test("suggestions need a session", async ({ data }) => {
  const user = await data.user();
  const ask = (q: string, cookie = `e2e-user=${user.id}`) =>
    fetch(`${APP_URL}/api/people?q=${encodeURIComponent(q)}`, {
      headers: { cookie },
    });
  expect((await ask(user.username, "")).status).toBe(401);
  const people = await (await ask(user.username)).json();
  // Nothing but what the list shows
  expect(people).toEqual([
    { username: user.username, name: user.name, image: "" },
  ]);
  expect(await (await ask(".*")).json()).toEqual([]);
});
