/**
 * @file unread.spec.ts
 * @brief Tests the number on the Activity link.
 */

import type { Page } from "@playwright/test";
import {
  callAction,
  card,
  expect,
  interceptAction,
  main,
  test,
  visit,
} from "../fixtures";

/** @brief Finds the Activity link of the sidebar. */
const activityLink = (page: Page) =>
  page.getByRole("link", { name: /^Activity/ });

test("activity is counted until it is seen", async ({ open, data }) => {
  const [author, other] = await Promise.all([data.user(), data.user("Tom")]);
  const thread = await data.thread(author, {
    // The author's own like is not news
    likes: [author, other].map((user) => ({
      user: user._id,
      createdAt: new Date(),
    })),
    reposts: [{ user: other._id, createdAt: new Date() }],
  });
  // A reply that also mentions the author counts once
  await data.thread(other, {
    parent: thread,
    mentions: [{ user: author._id, username: author.username }],
  });
  await data.thread(other, { quoteOf: thread._id });
  await data.user("Ines", {
    following: [{ user: author._id, createdAt: new Date() }],
  });
  const community = await data.community([author]);
  await data.communities.updateOne(
    { _id: community._id },
    { $set: { requests: [{ user: other._id, createdAt: new Date() }] } }
  );

  const page = await open(author);
  await visit(page, "/");
  await expect(activityLink(page)).toHaveAccessibleName("Activity, 6 unread");

  await activityLink(page).click();
  await expect(main(page).getByText("New", { exact: true })).toHaveCount(6);
  await expect(activityLink(page)).toHaveAccessibleName("Activity");
  // Still marked after the server knows they were seen
  await expect(main(page).getByText("New", { exact: true })).toHaveCount(6);

  await visit(page, "/activity");
  await expect(main(page)).toContainText("followed you");
  await expect(main(page).getByText("New", { exact: true })).toHaveCount(0);
});

test("something new shows up when returning to the tab", async ({
  open,
  data,
}) => {
  const [author, other] = await Promise.all([data.user(), data.user("Tom")]);
  const thread = await data.thread(author);
  const page = await open(author);
  await visit(page, "/activity");
  await page.waitForLoadState("networkidle");
  await expect(activityLink(page)).toHaveAccessibleName("Activity");

  const otherPage = await open(other);
  await visit(otherPage, `/thread/${thread._id}`);
  await card(otherPage, thread.text).getByRole("button", { name: /^Like/ }).click();
  await expect
    .poll(async () => (await data.threads.findOne({ _id: thread._id }))!.likes)
    .toHaveLength(1);
  await page.evaluate(() =>
    document.dispatchEvent(new Event("visibilitychange"))
  );
  await expect(activityLink(page)).toHaveAccessibleName("Activity, 1 unread");
});

test("many unread fit the phone tab bar", async ({ open, data }) => {
  const author = await data.user("Maya");
  const now = new Date();
  await data.thread(author, {
    likes: Array.from({ length: 12 }, () => ({ user: author._id, createdAt: now })),
  });
  const others = await Promise.all(
    Array.from({ length: 12 }, () =>
      data.user("Tom", { following: [{ user: author._id, createdAt: now }] })
    )
  );
  const page = await open(author, { viewport: { width: 320, height: 700 } });
  await visit(page, "/");
  await expect(activityLink(page)).toHaveAccessibleName(
    `Activity, ${others.length} unread`
  );
  await expect(activityLink(page)).toContainText("9+");
});

test("marking as seen refuses bad calls", async ({ open, data }) => {
  const user = await data.user();
  const seenAt = async () =>
    (await data.users.findOne({ _id: user._id }))!.activitySeenAt;
  const page = await open(user);
  const call = await interceptAction(page, () => page.goto("/activity"));
  expect(await seenAt()).toBeUndefined();
  expect((await callAction(call, null)).status, "signed out").toBe(500);
  expect((await callAction(call, user, [{ $gt: "" }])).status).toBe(500);

  // The future can't be marked as seen
  await callAction(call, user, ["2099-01-01T00:00:00.000Z"]);
  const seen = await seenAt();
  expect(seen.getTime()).toBeLessThanOrEqual(Date.now());
  // An older tab doesn't bring activity back
  await callAction(call, user, ["2020-01-01T00:00:00.000Z"]);
  expect(await seenAt()).toEqual(seen);
});
