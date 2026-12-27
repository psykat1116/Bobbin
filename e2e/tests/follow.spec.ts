/**
 * @file follow.spec.ts
 * @brief Tests following, the Following feed, and finding people.
 */

import {
  callAction,
  card,
  expect,
  interceptAction,
  main,
  test,
  visit,
} from "../fixtures";

test("following someone fills the Following feed", async ({ open, data }) => {
  const [viewer, followed, other] = await Promise.all([
    data.user(),
    data.user("Tom"),
    data.user("Ines"),
  ]);
  const [wanted, unwanted] = await Promise.all([
    data.thread(followed),
    data.thread(other),
  ]);
  const page = await open(viewer);

  await visit(page, "/");
  await page.getByRole("link", { name: "Following", exact: true }).click();
  await expect(page.getByText("not following anyone yet")).toBeVisible();

  await visit(page, `/profile/${followed.id}`);
  await main(page)
    .getByRole("button", { name: `Follow: ${followed.name}` })
    .click();
  await expect(main(page)).toContainText("1 follower");

  await visit(page, "/?feed=following");
  await expect(card(page, wanted.text)).toBeVisible();
  await expect(main(page).getByRole("article")).toHaveCount(1);

  await page.getByRole("link", { name: "For you" }).click();
  await expect(card(page, unwanted.text)).toBeVisible();

  const followedPage = await open(followed);
  await visit(followedPage, "/activity");
  await main(followedPage).getByText("followed you").click();
  await expect(followedPage).toHaveURL(new RegExp(`/profile/${viewer.id}`));
});

test("unfollowing", async ({ open, data }) => {
  const followed = await data.user("Tom");
  const viewer = await data.user("Maya", {
    following: [{ user: followed._id, createdAt: new Date() }],
  });
  const page = await open(viewer);
  await visit(page, `/profile/${followed.id}`);
  await main(page).getByRole("button", { name: /^Following/ }).click();
  await expect(main(page)).toContainText("0 followers");
  expect(await data.followingOf(viewer)).toEqual([]);
});

test("following a suggested person", async ({ open, data }) => {
  await data.user("Suggested");
  const viewer = await data.user();
  const page = await open(viewer);
  await visit(page, "/");
  const sidebar = page.getByRole("complementary", { name: "Suggestions" });
  const button = sidebar.getByRole("button", { name: /^Follow: / }).first();
  const name = (await button.getAttribute("aria-label"))!;
  await sidebar.getByRole("button", { name }).click();
  await expect(sidebar.getByRole("button", { name })).toHaveCount(0);
  await expect.poll(() => data.followingOf(viewer)).toHaveLength(1);
});

test("clicking follow quickly counts once", async ({ open, data }) => {
  const [viewer, target] = await Promise.all([data.user(), data.user("Tom")]);
  const page = await open(viewer);
  await visit(page, `/profile/${target.id}`);
  const button = main(page).getByRole("button", { name: /Follow/ }).first();
  for (let i = 0; i < 5; i++) await button.click();
  await page.waitForLoadState("networkidle");
  expect(await data.followingOf(viewer)).toEqual([String(target._id)]);
});

test("your own profile has no follow button", async ({ open, data }) => {
  const user = await data.user();
  const page = await open(user);
  await visit(page, `/profile/${user.id}`);
  await expect(page.getByRole("link", { name: "Edit profile" })).toBeVisible();
  await expect(main(page).getByRole("button", { name: /Follow/ })).toHaveCount(0);
});

test("the follow action refuses bad calls", async ({ open, data }) => {
  const [viewer, target] = await Promise.all([data.user(), data.user("Tom")]);
  const page = await open(viewer);
  await visit(page, `/profile/${target.id}`);
  const call = await interceptAction(page, () =>
    main(page).getByRole("button", { name: /^Follow: / }).click()
  );
  await expect(main(page)).toContainText("Try again");

  const own = String(viewer._id);
  expect((await callAction(call, null)).status, "signed out").toBe(500);
  expect((await callAction(call, viewer, [own, true])).status, "self").toBe(500);
  expect(
    (await callAction(call, viewer, [{ $ne: null }, true])).status,
    "query object"
  ).toBe(500);
  expect(
    (await callAction(call, viewer, ["0".repeat(24), true])).status,
    "missing person"
  ).toBe(500);
  expect(await data.followingOf(viewer)).toEqual([]);

  // Replayed by someone else, it only affects them
  expect((await callAction(call, target, [own, true])).status).toBe(200);
  expect(await data.followingOf(target)).toEqual([own]);
  expect(await data.followingOf(viewer)).toEqual([]);
});

test("finding people by name", async ({ open, data }) => {
  const [viewer, target, other] = await Promise.all([
    data.user(),
    data.user("Kwame"),
    data.user("Ines"),
  ]);
  const page = await open(viewer);
  const search = async (text: string) => {
    await main(page).getByRole("searchbox").fill(text);
    await page.keyboard.press("Enter");
    await page.waitForURL((url) => url.searchParams.get("q") === text);
  };
  await visit(page, "/search");
  await search(target.name);
  await expect(main(page).getByText(`@${target.username}`)).toBeVisible();
  await expect(main(page).getByText(`@${other.username}`)).toHaveCount(0);
  // Characters with a meaning in regular expressions are only text
  await search("(.*[");
  await expect(main(page)).toContainText('No one matches "(.*["');
});
