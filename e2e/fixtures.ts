/**
 * @file fixtures.ts
 * @brief What the tests share: test data, signed-in browsers and common steps.
 */

import { randomBytes } from "node:crypto";
import {
  test as base,
  expect,
  type BrowserContextOptions,
  type Page,
  type Request,
  type Route,
} from "@playwright/test";
import mongoose from "mongoose";

import { png } from "./images";
import { APP_URL, MONGODB_URL, SERVICES_URL } from "./urls";

export { expect };

/** @brief A Mongo _id. */
type Id = mongoose.Types.ObjectId;
/** @brief The test database. */
type Db = mongoose.mongo.Db;

/** @brief A person created for a test. */
export interface TestUser {
  _id: Id;
  /** Clerk id, used in URLs and sessions */
  id: string;
  name: string;
  username: string;
}

/** @brief A community created for a test. */
export interface TestCommunity {
  _id: Id;
  /** Clerk organization id */
  id: string;
  name: string;
}

/** @brief Makes a new Mongo _id. */
const newId = () => new mongoose.Types.ObjectId();
/**
 * @brief Makes a text unique, because all tests share one database.
 *
 * @param text The readable part, which comes first.
 */
export const unique = (text: string) =>
  `${text} ${randomBytes(4).toString("hex")}`;

/**
 * @brief Puts records straight into the database, as a starting point for a
 *   test.
 */
export class Data {
  constructor(readonly db: Db) {}

  /** The `users` collection */
  get users() {
    return this.db.collection("users");
  }
  /** The `threads` collection */
  get threads() {
    return this.db.collection("threads");
  }
  /** The `communities` collection */
  get communities() {
    return this.db.collection("communities");
  }
  /** The `uploads` collection */
  get uploads() {
    return this.db.collection("uploads");
  }

  /**
   * @brief Creates a person who has finished onboarding.
   *
   * @param name Start of the name. The rest makes it unique.
   * @param fields Fields to add or replace.
   */
  async user(name = "Maya", fields: object = {}): Promise<TestUser> {
    const fullName = unique(name);
    const username = fullName.toLowerCase().replaceAll(" ", "_");
    const user = {
      _id: newId(),
      id: `user_${username}`,
      name: fullName,
      username,
      bio: "Collects old maps.",
      image: "",
      onboarded: true,
      threads: [],
      following: [],
      communities: [],
      ...fields,
    };
    await this.users.insertOne(user);
    return user;
  }

  /**
   * @brief Creates a thread, or a reply when there is a `parent`.
   *
   * @param author Who wrote it.
   * @param options `text` defaults to something unique, so it can be found on
   *   a page. `minutesAgo` sets its age. Anything else becomes a field.
   */
  async thread(
    author: TestUser,
    {
      text = unique("Thread"),
      parent,
      minutesAgo = 0,
      ...fields
    }: {
      text?: string;
      parent?: { _id: Id };
      minutesAgo?: number;
      [field: string]: unknown;
    } = {}
  ) {
    const thread = {
      _id: newId(),
      text,
      author: author._id,
      createdAt: new Date(Date.now() - minutesAgo * 60_000),
      children: [],
      likes: [],
      images: [],
      ...(parent && { parentId: String(parent._id) }),
      ...fields,
    };
    await this.threads.insertOne(thread);
    if (parent) {
      await this.threads.updateOne(
        { _id: parent._id },
        { $push: { children: thread._id as never } }
      );
    } else {
      await this.users.updateOne(
        { _id: author._id },
        { $push: { threads: thread._id as never } }
      );
    }
    return thread;
  }

  /**
   * @brief Creates an organization that exists in Clerk but was never copied
   *   to the app.
   *
   * @param members Its members. The first one runs it.
   * @param fields Fields to add or replace in Clerk.
   */
  async organization(members: TestUser[], fields: object = {}) {
    const name = unique("Night Owls");
    const id = `org_${randomBytes(6).toString("hex")}`;
    await fetch(`${SERVICES_URL}/organizations/${id}`, {
      method: "PUT",
      body: JSON.stringify({
        id,
        name,
        slug: null,
        imageUrl: "",
        createdBy: members[0].id,
        memberIds: members.map((member) => member.id),
        ...fields,
      }),
    });
    return { id, name };
  }

  /**
   * @brief Creates a community, both in Clerk and in the app.
   *
   * @param members Its members. The first one runs it.
   * @param fields Fields to add or replace in Clerk.
   */
  async community(
    members: TestUser[],
    fields: object = {}
  ): Promise<TestCommunity> {
    const { id, name } = await this.organization(members, fields);
    const community = {
      _id: newId(),
      id,
      name,
      username: id,
      bio: "For late thinkers.",
      image: "",
      createdBy: members[0]._id,
      members: members.map((member) => member._id),
      threads: [],
    };
    await this.communities.insertOne(community);
    return community;
  }

  /** @brief Lists the Mongo _ids of the people someone follows. */
  async followingOf(user: TestUser): Promise<string[]> {
    const { following } = (await this.users.findOne({ _id: user._id }))!;
    return following.map((follow: { user: Id }) => String(follow.user));
  }
}

/** @brief How to open a browser. */
interface SessionOptions extends BrowserContextOptions {
  /** The organization selected in Clerk's switcher */
  org?: { id: string; name: string; role?: "org:admin" | "org:member" };
}

/** @brief Opens a browser as someone, or as a visitor when `user` is null. */
type Open = (
  user: Pick<TestUser, "id"> | null,
  options?: SessionOptions
) => Promise<Page>;

/** @brief Playwright's `test`, extended with `open` and `data`. */
export const test = base.extend<{ open: Open }, { data: Data }>({
  data: [
    async ({}, provide) => {
      const connection = await mongoose
        .createConnection(MONGODB_URL)
        .asPromise();
      await provide(new Data(connection.db!));
      await connection.close();
    },
    { scope: "worker" },
  ],

  /** Opens a browser signed in as someone. Fails the test on page errors. */
  open: async ({ browser }, provide) => {
    const contexts: Awaited<ReturnType<typeof browser.newContext>>[] = [];
    const pageErrors: string[] = [];
    await provide(async (user, { org, ...options } = {}) => {
      const context = await browser.newContext({ baseURL: APP_URL, ...options });
      contexts.push(context);
      const cookies = {
        ...(user && { "e2e-user": user.id }),
        ...(org && {
          "e2e-org": org.id,
          "e2e-org-name": encodeURIComponent(org.name),
          "e2e-org-role": org.role ?? "org:member",
        }),
      };
      await context.addCookies(
        Object.entries(cookies).map(([name, value]) => ({
          name,
          value,
          url: APP_URL,
        }))
      );
      // Pictures on other hosts are never fetched for real
      await context.route(/_next\/image\?url=https/, (route) =>
        route.fulfill({
          contentType: "image/png",
          body: png("remote.png").buffer,
        })
      );
      const page = await context.newPage();
      page.on("pageerror", (error) =>
        pageErrors.push(`${page.url()}: ${error.message}`)
      );
      return page;
    });
    await Promise.all(contexts.map((context) => context.close()));
    expect(pageErrors, "errors in the browser").toEqual([]);
  },
});

/**
 * @brief Goes to a page and waits until it reacts to input.
 *
 * @param page The browser page.
 * @param path Path in the app.
 */
export async function visit(page: Page, path: string) {
  await page.goto(path);
  await page.locator("html[data-ready]").waitFor();
}

/**
 * @brief Finds the main part of the page, without navigation and suggestions.
 */
export const main = (page: Page) => page.getByRole("main");
/** @brief Finds the first thread card that contains a text. */
export const card = (page: Page, text: string) =>
  page.locator("article", { hasText: text }).first();

/**
 * @brief Picks an item from the "…" menu of a thread.
 *
 * @param page The browser page.
 * @param text Text of the thread.
 * @param item Name of the item, for example "Edit".
 */
export async function openThreadMenu(page: Page, text: string, item: string) {
  await card(page, text).getByRole("button", { name: "Thread options" }).click();
  await page.getByRole("menuitem", { name: item }).click();
}

/* ---------- Calling server actions directly, as an attacker would ---------- */

/** @brief A recorded server action. */
export interface ActionCall {
  url: string;
  headers: Record<string, string>;
  args: any[];
}

/**
 * @brief Records the server action that `act` triggers, and stops it from
 *   running.
 *
 * @param page The browser page.
 * @param act Does something that calls an action, such as a click.
 * @returns The call, to send again with {@link callAction}.
 */
export async function interceptAction(
  page: Page,
  act: () => Promise<unknown>
): Promise<ActionCall> {
  const { promise, resolve } = Promise.withResolvers<Request>();
  const stop = async (route: Route) => {
    const request = route.request();
    if (request.method() !== "POST" || !request.headers()["next-action"]) {
      return route.fallback();
    }
    await route.abort();
    resolve(request);
  };
  await page.route("**/*", stop);
  await act();
  const request = await promise;
  await page.unroute("**/*", stop);
  const { "next-action": action, "content-type": type } = request.headers();
  return {
    url: request.url(),
    headers: {
      "next-action": action,
      "content-type": type,
      accept: "text/x-component",
      origin: APP_URL,
    },
    args: JSON.parse(request.postData()!),
  };
}

/**
 * @brief Sends a recorded action as someone else, or with other arguments.
 *
 * @param call The recorded action.
 * @param user Who sends it, or null for a visitor.
 * @param args Arguments to send instead of the recorded ones.
 * @returns The status and body of the answer.
 */
export async function callAction(
  call: ActionCall,
  user: Pick<TestUser, "id"> | null,
  args: unknown[] = call.args
) {
  const response = await fetch(call.url, {
    method: "POST",
    headers: {
      ...call.headers,
      ...(user && { cookie: `e2e-user=${user.id}` }),
    },
    body: JSON.stringify(args),
    redirect: "manual",
  });
  return { status: response.status, text: await response.text() };
}
