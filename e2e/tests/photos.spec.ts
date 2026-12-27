/**
 * @file photos.spec.ts
 * @brief Tests photos: picking, uploading, viewing, deleting, and attempts to
 *   cheat.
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
} from "../fixtures";
import { png } from "../images";
import { APP_URL, NO_UPLOADS_URL, SERVICES_URL } from "../urls";

/** @brief Finds the hidden file input. */
const picker = (page: Page) => main(page).locator("input[type=file]");
/** @brief Submits the post form. */
const post = (page: Page) => page.getByRole("button", { name: "Post" }).click();
/** @brief Lists the files the app has asked UploadThing to delete. */
const deletedFiles = async (): Promise<string[]> =>
  (await (await fetch(`${SERVICES_URL}/state`)).json()).deletedFiles;

test("posting a photo with text", async ({ open, data }) => {
  const user = await data.user();
  const text = unique("One photo");
  const page = await open(user);
  await visit(page, "/create");
  await page.getByRole("textbox").fill(text);
  await picker(page).setInputFiles(png("wide.png", 320, 200));
  await expect(page.getByAltText("Photo 1")).toBeVisible();
  await post(page);
  await expect(page).toHaveURL(/\/$/);

  const image = card(page, text).getByRole("button", { name: /^Open Photo/ }).locator("img");
  await expect
    .poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  const thread = (await data.threads.findOne({ text }))!;
  expect(thread.images).toMatchObject([{ width: 320, height: 200 }]);
  expect((await data.uploads.findOne({ thread: thread._id }))!.owner).toBe(user.id);
});

test("four photos keep their order and open full size", async ({
  open,
  data,
}) => {
  const user = await data.user();
  const page = await open(user);
  await visit(page, "/create");
  await picker(page).setInputFiles([png("a.png", 100), png("b.png", 110), png("c.png", 120)]);
  await expect(page.getByAltText("Photo 3")).toBeVisible();
  await picker(page).setInputFiles([png("d.png", 130), png("e.png", 140)]);
  await expect(page.getByText("up to 4 photos")).toBeVisible();
  await expect(page.getByRole("button", { name: "Add photos" })).toBeDisabled();
  await post(page);
  await expect(page).toHaveURL(/\/$/);

  await page
    .getByRole("button", { name: `Open Photo 1 of 4 by ${user.name}` })
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Photo 1 of 4");
  await page.keyboard.press("ArrowRight");
  await expect(dialog).toContainText("Photo 2 of 4");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);

  const thread = (await data.threads.findOne({ author: user._id }))!;
  expect(thread.images.map((image: any) => image.width)).toEqual([100, 110, 120, 130]);
});

test("files that aren't usable photos are refused", async ({ open, data }) => {
  const page = await open(await data.user());
  await visit(page, "/create");
  await picker(page).setInputFiles([
    { name: "x.svg", mimeType: "image/svg+xml", buffer: Buffer.from("<svg/>") },
    { ...png("big.png"), buffer: Buffer.alloc(9 * 1024 * 1024) },
  ]);
  await expect(page.getByText("Use JPG, PNG")).toBeVisible();
  await expect(page.getByAltText("Photo 1")).toHaveCount(0);
});

test("a removed photo isn't posted", async ({ open, data }) => {
  const user = await data.user();
  const text = unique("No photo");
  const page = await open(user);
  await visit(page, "/create");
  await picker(page).setInputFiles(png("a.png"));
  await page.getByRole("button", { name: "Remove photo 1" }).click();
  await page.getByRole("textbox").fill(text);
  await post(page);
  await expect(card(page, text)).toBeVisible();
  expect(await data.uploads.countDocuments({ owner: user.id })).toBe(0);
});

test("a failed upload keeps the draft", async ({ open, data }) => {
  const text = unique("Will fail");
  const page = await open(await data.user());
  await visit(page, "/create");
  await page.getByRole("textbox").fill(text);
  await picker(page).setInputFiles(png("a.png"));
  await expect(page.getByAltText("Photo 1")).toBeVisible();
  const uploads = `${SERVICES_URL}/**`;
  await page.route(uploads, (route) =>
    route.request().method() === "PUT"
      ? route.fulfill({ status: 400, json: { error: "no" } })
      : route.continue()
  );
  await post(page);
  await expect(page.getByText("photos didn't upload")).toBeVisible();
  await expect(page.getByRole("textbox")).toHaveValue(text);
  expect(await data.threads.countDocuments({ text })).toBe(0);

  await page.unroute(uploads);
  await post(page);
  await expect(card(page, text)).toBeVisible();
});

test("deleting a thread deletes its photos and its replies' photos", async ({
  open,
  data,
}) => {
  const [author, replier] = await Promise.all([data.user(), data.user("Tom")]);
  const text = unique("With photo");
  const page = await open(author);
  await visit(page, "/create");
  await page.getByRole("textbox").fill(text);
  await picker(page).setInputFiles(png("a.png"));
  await expect(page.getByAltText("Photo 1")).toBeVisible();
  await post(page);
  await expect(card(page, text)).toBeVisible();
  const thread = (await data.threads.findOne({ text }))!;

  const replyPage = await open(replier);
  await visit(replyPage, `/thread/${thread._id}`);
  await picker(replyPage).setInputFiles(png("b.png"));
  await expect(replyPage.getByAltText("Photo 1")).toBeVisible();
  await replyPage.getByRole("button", { name: "Reply", exact: true }).click();
  await expect(
    replyPage.getByRole("button", { name: `Open Photo by ${replier.name}` })
  ).toBeVisible();

  const owned = { owner: { $in: [author.id, replier.id] } };
  const keys = (await data.uploads.find(owned).toArray()).map(({ key }) => key);
  expect(keys).toHaveLength(2);
  await visit(page, `/thread/${thread._id}`);
  await openThreadMenu(page, text, "Delete");
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect
    .poll(async () => {
      const deleted = await deletedFiles();
      return keys.every((key) => deleted.includes(key));
    })
    .toBe(true);
  await expect.poll(() => data.uploads.countDocuments(owned)).toBe(0);
});

test("photos can't be stolen, reused or forged", async ({ open, data }) => {
  const [owner, thief] = await Promise.all([data.user(), data.user("Tom")]);
  const text = unique("Mine");
  const page = await open(owner);
  await visit(page, "/create");
  await page.getByRole("textbox").fill(text);
  await picker(page).setInputFiles(png("a.png"));
  await expect(page.getByAltText("Photo 1")).toBeVisible();
  // The upload is a request to another address, so only posting is stopped
  const call = await interceptAction(page, () => post(page));
  const [body, [photo], ...rest] = call.args;
  const attempt = async (user: typeof owner | null, photos: unknown[]) =>
    callAction(call, user, [body, photos, ...rest]);
  const refused = "couldn't be attached";

  expect((await attempt(thief, [photo])).text).toContain(refused);
  expect((await attempt(owner, [photo, photo])).text).toContain(refused);
  expect((await attempt(owner, [{ ...photo, key: "made-up" }])).text).toContain(refused);
  expect((await attempt(owner, Array(5).fill(photo))).status).toBe(500);
  expect((await attempt(owner, [{ ...photo, key: { $ne: null } }])).status).toBe(500);
  expect((await attempt(null, [photo])).status).toBe(500);
  const authors = { author: { $in: [owner._id, thief._id] } };
  expect(await data.threads.countDocuments(authors)).toBe(0);

  await post(page);
  await expect(card(page, text)).toBeVisible();
  expect((await attempt(owner, [photo])).text, "used already").toContain(refused);
  expect(await data.threads.countDocuments(authors)).toBe(1);
});

test("the upload route checks who and what", async ({ data }) => {
  const user = await data.user();
  const file = { name: "a.png", size: 9, type: "image/png", lastModified: 1 };
  const request = async (files: object[], cookie = `e2e-user=${user.id}`) => {
    const response = await fetch(
      `${APP_URL}/api/uploadthing?slug=threadPhotos&actionType=upload`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-uploadthing-package": "e2e",
          "x-uploadthing-version": "7.7.4",
          cookie,
        },
        body: JSON.stringify({ files, input: null }),
      }
    );
    return response.ok;
  };
  expect(await request([file]), "a valid request").toBe(true);
  expect(await request([file], ""), "signed out").toBe(false);
  expect(await request([{ ...file, type: "image/svg+xml" }]), "SVG").toBe(false);
  expect(await request([{ ...file, size: 9 * 1024 * 1024 }]), "9 MB").toBe(false);
  expect(await request(Array(5).fill(file)), "five files").toBe(false);
});

test("an upload callback with a bad signature is refused", async ({ data }) => {
  const key = unique("forged");
  const url = "https://utfs.io/f/x";
  const response = await fetch(`${APP_URL}/api/uploadthing?slug=threadPhotos`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "uploadthing-hook": "callback",
      "x-uploadthing-signature": "hmac-sha256=00",
    },
    body: JSON.stringify({
      status: "uploaded",
      metadata: { userId: "someone" },
      origin: APP_URL,
      file: { name: "a", size: 1, type: "image/png", key, url, appUrl: url, ufsUrl: url, fileHash: "h", customId: null },
    }),
  });
  expect(response.status).toBe(400);
  expect(await data.uploads.countDocuments({ key })).toBe(0);
});

test("without an upload token, photos are switched off but posting works", async ({
  open,
  data,
}) => {
  const text = unique("Text only");
  const page = await open(await data.user(), { baseURL: NO_UPLOADS_URL });
  await visit(page, "/create");
  await expect(
    page.getByRole("button", { name: "Photo uploads aren't set up" })
  ).toBeDisabled();
  await page.getByRole("textbox").fill(text);
  await post(page);
  await expect(card(page, text)).toBeVisible();
});
