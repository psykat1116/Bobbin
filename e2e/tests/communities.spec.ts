/**
 * @file communities.spec.ts
 * @brief Tests posting in communities, copying them from Clerk, join requests
 *   and webhooks.
 */

import { createHmac, randomBytes } from "node:crypto";

import {
  callAction,
  card,
  expect,
  interceptAction,
  main,
  test,
  unique,
  visit,
} from "../fixtures";
import { APP_URL, WEBHOOK_SECRET } from "../urls";

test("posting in a community as a member", async ({ open, data }) => {
  const user = await data.user();
  const community = await data.community([user]);
  const text = unique("Owl post");
  const page = await open(user, { org: community });
  await visit(page, "/create");
  await expect(page.getByText(`Posting in ${community.name}`)).toBeVisible();
  await page.getByRole("textbox").fill(text);
  await page.getByRole("button", { name: "Post" }).click();
  await expect(card(page, text)).toContainText(community.name);

  await visit(page, `/communities/${community.id}`);
  await expect(card(page, text)).toBeVisible();
  await page.getByRole("tab", { name: /Members/ }).click();
  await expect(main(page).getByText(user.name).last()).toBeVisible();
});

test("a community missing here is copied when a member posts", async ({
  open,
  data,
}) => {
  const [user, colleague] = await Promise.all([data.user(), data.user("Tom")]);
  const org = await data.organization([user, colleague]);
  const text = unique("First post");
  const page = await open(user, { org });
  await visit(page, "/create");
  await page.getByRole("textbox").fill(text);
  await page.getByRole("button", { name: "Post" }).click();
  await expect(card(page, text)).toContainText(org.name);
  const community = (await data.communities.findOne({ id: org.id }))!;
  expect(community.members).toHaveLength(2);
  expect(community.threads).toHaveLength(1);
});

test("a community missing here is copied once when members visit together", async ({
  data,
}) => {
  const user = await data.user();
  const org = await data.organization([user]);
  const pages = await Promise.all(
    Array.from({ length: 5 }, async () => {
      const response = await fetch(`${APP_URL}/communities/${org.id}`, {
        headers: { cookie: `e2e-user=${user.id}; e2e-org=${org.id}` },
      });
      return response.text();
    })
  );
  for (const html of pages) expect(html).toContain(org.name);
  expect(await data.communities.countDocuments({ id: org.id })).toBe(1);
});

test("a community Clerk doesn't know", async ({ open, data }) => {
  const text = unique("Nowhere");
  const page = await open(await data.user(), {
    org: { id: "org_unknown", name: "Ghosts" },
  });
  await visit(page, "/create");
  await page.getByRole("textbox").fill(text);
  await page.getByRole("button", { name: "Post" }).click();
  await expect(page.getByText("community couldn't be loaded")).toBeVisible();
  expect(await data.threads.countDocuments({ text })).toBe(0);
});

/* ---------- Join requests ---------- */

test("asking to join, and being let in", async ({ open, data }) => {
  const [admin, person] = await Promise.all([data.user(), data.user("Tom")]);
  const community = await data.community([admin]);
  const path = `/communities/${community.id}`;
  const stored = async () =>
    (await data.communities.findOne({ _id: community._id }))!;

  const page = await open(person);
  await visit(page, path);
  await expect(page.getByRole("tab", { name: /Requests/ })).toHaveCount(0);
  const ask = main(page).getByRole("button", { name: "Request to join" });
  await ask.click();
  await main(page).getByRole("button", { name: "Cancel request" }).click();
  await expect(ask).toBeVisible();
  await expect.poll(async () => (await stored()).requests).toEqual([]);
  await ask.click();
  await expect(page.getByText("An admin will review")).toBeVisible();
  await expect.poll(async () => (await stored()).requests).toHaveLength(1);

  // The admin hasn't selected the community in the switcher
  const adminPage = await open(admin);
  await visit(adminPage, "/activity");
  await main(adminPage).getByText(`${person.name} asked to join`).click();
  await expect(adminPage).toHaveURL(new RegExp(path));
  await adminPage.getByRole("tab", { name: "Requests 1" }).click();
  await adminPage.getByRole("button", { name: `Approve ${person.name}` }).click();
  await expect(adminPage.getByText("No open requests")).toBeVisible();
  const { members, requests } = await stored();
  expect(members.map(String)).toEqual([admin._id, person._id].map(String));
  expect(requests).toEqual([]);

  await visit(page, path);
  await expect(page.getByRole("tab", { name: "Members 2" })).toBeVisible();
  await expect(ask).toHaveCount(0);
});

test("members can't ask to join, and asking twice counts once", async ({
  open,
  data,
}) => {
  const [admin, person] = await Promise.all([data.user(), data.user("Tom")]);
  const community = await data.community([admin]);
  const page = await open(person);
  await visit(page, `/communities/${community.id}`);
  const call = await interceptAction(page, () =>
    page.getByRole("button", { name: "Request to join" }).click()
  );
  for (const user of [admin, person, person]) {
    expect((await callAction(call, user)).status).toBe(200);
  }
  const { requests } = (await data.communities.findOne({
    _id: community._id,
  }))!;
  expect(requests.map(({ user }: { user: unknown }) => String(user))).toEqual([
    String(person._id),
  ]);
});

test("declining a request", async ({ open, data }) => {
  const [admin, person] = await Promise.all([data.user(), data.user("Tom")]);
  const community = await data.community([admin]);
  await data.communities.updateOne(
    { _id: community._id },
    { $set: { requests: [{ user: person._id, createdAt: new Date() }] } }
  );
  const page = await open(admin, { org: { ...community, role: "org:admin" } });
  await visit(page, `/communities/${community.id}`);
  await page.getByRole("tab", { name: "Requests 1" }).click();
  await page.getByRole("button", { name: `Decline ${person.name}` }).click();
  await expect(page.getByText("No open requests")).toBeVisible();
  const { members } = (await data.communities.findOne({ _id: community._id }))!;
  expect(members).toHaveLength(1);
});

test("a refusal by Clerk is explained and keeps the request", async ({
  open,
  data,
}) => {
  const [admin, person] = await Promise.all([data.user(), data.user("Tom")]);
  const community = await data.community([admin], { maxMembers: 1 });
  await data.communities.updateOne(
    { _id: community._id },
    { $set: { requests: [{ user: person._id, createdAt: new Date() }] } }
  );
  const page = await open(admin);
  await visit(page, `/communities/${community.id}`);
  await page.getByRole("tab", { name: "Requests 1" }).click();
  await page.getByRole("button", { name: `Approve ${person.name}` }).click();
  await expect(page.getByText("This organization is full.")).toBeVisible();
  const { members, requests } = (await data.communities.findOne({
    _id: community._id,
  }))!;
  expect(members).toHaveLength(1);
  expect(requests).toHaveLength(1);
});

test("only admins can answer requests", async ({ open, data }) => {
  const [admin, member, person] = await Promise.all([
    data.user(),
    data.user("Ines"),
    data.user("Tom"),
  ]);
  const community = await data.community([admin, member]);
  await data.communities.updateOne(
    { _id: community._id },
    { $set: { requests: [{ user: person._id, createdAt: new Date() }] } }
  );
  const memberPage = await open(member, { org: community });
  await visit(memberPage, `/communities/${community.id}`);
  await expect(memberPage.getByRole("tab", { name: /Members/ })).toBeVisible();
  await expect(memberPage.getByRole("tab", { name: /Requests/ })).toHaveCount(0);

  const page = await open(admin);
  await visit(page, `/communities/${community.id}`);
  await page.getByRole("tab", { name: "Requests 1" }).click();
  const call = await interceptAction(page, () =>
    page.getByRole("button", { name: `Approve ${person.name}` }).click()
  );
  const refused = "Only an admin";
  expect((await callAction(call, person)).text).toContain(refused);
  expect((await callAction(call, member)).text).toContain(refused);
  expect((await callAction(call, null)).status, "signed out").toBe(500);
  const [, personId, accept] = call.args;
  expect(
    (await callAction(call, admin, [{ $ne: null }, personId, accept])).status
  ).toBe(500);
  // An admin can't pull in someone who never asked
  const stranger = await data.user("Kwame");
  expect(
    (await callAction(call, admin, [community.id, String(stranger._id), true]))
      .text
  ).toContain("no longer open");
  const { members } = (await data.communities.findOne({ _id: community._id }))!;
  expect(members).toHaveLength(2);
});

/* ---------- Clerk webhooks ---------- */

/**
 * @brief Sends a signed Clerk webhook to the app.
 *
 * @param type The event, for example "organization.created".
 * @param data What the event is about.
 * @param secret Signing secret. A wrong one tests the refusal.
 */
async function sendWebhook(type: string, data: object, secret = WEBHOOK_SECRET) {
  const id = `msg_${randomBytes(6).toString("hex")}`;
  const timestamp = String(Math.floor(Date.now() / 1000));
  const body = JSON.stringify({ type, object: "event", data });
  const signature = createHmac(
    "sha256",
    Buffer.from(secret.replace("whsec_", ""), "base64")
  )
    .update(`${id}.${timestamp}.${body}`)
    .digest("base64");
  const response = await fetch(`${APP_URL}/api/webhook/clerk`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "svix-id": id,
      "svix-timestamp": timestamp,
      "svix-signature": `v1,${signature}`,
    },
    body,
  });
  return response.status;
}

test("webhooks: repeated and out of order deliveries", async ({ data }) => {
  const [owner, member] = await Promise.all([data.user(), data.user("Tom")]);
  const id = `org_${randomBytes(6).toString("hex")}`;
  const organization = {
    id,
    name: "Hooked",
    slug: id.toLowerCase(),
    image_url: "",
    created_by: owner.id,
  };
  const membership = {
    organization: { id },
    public_user_data: { user_id: member.id },
  };
  const members = async () =>
    (await data.communities.findOne({ id }))!.members.map(String);

  // Before the community exists
  expect(await sendWebhook("organizationMembership.deleted", membership)).toBe(201);
  expect(await sendWebhook("organization.deleted", { id })).toBe(201);

  expect(await sendWebhook("organization.updated", organization)).toBe(201);
  const created = await Promise.all(
    [1, 2, 3].map(() => sendWebhook("organization.created", organization))
  );
  expect(created).toEqual([201, 201, 201]);
  expect(await data.communities.countDocuments({ id })).toBe(1);

  await sendWebhook("organizationMembership.created", membership);
  await sendWebhook("organizationMembership.created", membership);
  expect(await members()).toEqual([String(member._id)]);
  await sendWebhook("organizationMembership.deleted", membership);
  expect(await members()).toEqual([]);

  expect(await sendWebhook("organization.deleted", { id })).toBe(201);
  expect(await sendWebhook("organization.deleted", { id })).toBe(201);
  expect(await data.communities.countDocuments({ id })).toBe(0);
});

test("webhooks: a bad signature is refused", async ({ data }) => {
  const id = `org_${randomBytes(6).toString("hex")}`;
  const organization = { id, name: "Forged", slug: id, created_by: "x" };
  const status = await sendWebhook("organization.created", organization, "whsec_d3Jvbmc=");
  expect(status).toBe(400);
  expect(await data.communities.countDocuments({ id })).toBe(0);
});
