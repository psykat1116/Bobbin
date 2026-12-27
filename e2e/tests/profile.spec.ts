/**
 * @file profile.spec.ts
 * @brief Tests onboarding, and editing profiles.
 */

import {
  callAction,
  expect,
  interceptAction,
  main,
  test,
  unique,
  visit,
} from "../fixtures";
import { png } from "../images";

test("onboarding creates a profile", async ({ open, data }) => {
  const taken = await data.user();
  const id = unique("user_new").replace(" ", "_");
  const username = unique("Fresh").replace(" ", "_");
  const page = await open({ id });
  await visit(page, "/onboarding");

  await test.step("the preview follows the fields", async () => {
    await page.getByLabel("Name", { exact: true }).fill("Priya Raman");
    await page.getByLabel("Bio").fill("Slow trains, fast coffee.");
    const preview = page.locator("form [aria-hidden]");
    await expect(preview.getByText("Priya Raman")).toBeVisible();
    await expect(preview.getByText("Slow trains, fast coffee.")).toBeVisible();
    await page
      .getByLabel("Choose a profile photo")
      .setInputFiles(png("me.png"));
    await expect(page.locator('form img[src^="data:image"]')).toBeVisible();
    await page.reload();
    await page.locator("html[data-ready]").waitFor();
  });

  await test.step("a taken username is refused", async () => {
    await page.getByLabel("Name", { exact: true }).fill("Priya Raman");
    await page.getByLabel("Bio").fill("Slow trains, fast coffee.");
    await page.getByLabel("Username").fill(taken.username);
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByText("That username is taken")).toBeVisible();
  });

  await test.step("a free one is saved in lower case", async () => {
    await page.getByLabel("Username").fill(username);
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page).toHaveURL(/\/$/);
    const profile = await data.users.findOne({ id });
    expect(profile).toMatchObject({
      name: "Priya Raman",
      username: username.toLowerCase(),
      onboarded: true,
    });
  });
});

test("onboarding explains what is missing", async ({ open }) => {
  const page = await open({ id: unique("user_new").replace(" ", "_") });
  await visit(page, "/onboarding");
  await page.getByLabel("Name", { exact: true }).fill("Al");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByLabel("Name", { exact: true })).toHaveAttribute(
    "aria-invalid",
    "true"
  );
  await expect(page).toHaveURL(/\/onboarding/);
});

test("editing your own profile", async ({ open, data }) => {
  const image = "https://img.clerk.com/original.png";
  const user = await data.user("Maya", { image });
  const username = unique("renamed").replace(" ", "_");
  const page = await open(user);
  await visit(page, `/profile/${user.id}`);
  await page.getByRole("link", { name: "Edit profile" }).click();
  await expect(page).toHaveURL(/\/profile\/edit/);
  await page.getByLabel("Username").fill(username);

  const save = () => page.getByRole("button", { name: "Save" }).click();
  const call = await interceptAction(page, save);
  expect((await callAction(call, null)).status, "signed out").toBe(500);
  await callAction(call, user, [
    { ...call.args[0], profile_photo: "https://evil.example/x.png" },
  ]);
  expect((await data.users.findOne({ id: user.id }))!.image).toBe(image);

  await save();
  await expect(page).toHaveURL(new RegExp(`/profile/${user.id}`));
  await expect(main(page).getByText(`@${username}`)).toBeVisible();
});

test("someone else's profile can't be edited", async ({ open, data }) => {
  const other = await data.user("Tom");
  const page = await open(await data.user());
  await visit(page, `/profile/${other.id}`);
  await expect(main(page).getByRole("heading", { name: other.name })).toBeVisible();
  await expect(page.getByRole("link", { name: "Edit profile" })).toHaveCount(0);
});

test("a photo from an unknown host becomes initials", async ({ open, data }) => {
  const user = await data.user("Zed", { image: "https://evil.example/x.png" });
  const page = await open(user);
  await visit(page, `/profile/${user.id}`);
  await expect(main(page).getByRole("heading", { name: user.name })).toBeVisible();
  await expect(main(page).getByText("Z", { exact: true })).toBeVisible();
  await expect(page.locator('img[src*="evil.example"]')).toHaveCount(0);
});
