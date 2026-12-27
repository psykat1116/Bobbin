/**
 * @file outage.spec.ts
 * @brief Tests what people see while the database is down.
 *
 * Runs after all other tests, because they share the database.
 */

import { expect, main, test, visit } from "../fixtures";
import { SERVICES_URL } from "../urls";

/** @brief Starts or stops the database. */
const database = (action: "start" | "stop") =>
  fetch(`${SERVICES_URL}/database/${action}`, { method: "POST" });

test.afterEach(() => database("start"));

test("a database outage shows an error, and Try again recovers", async ({
  open,
  data,
}) => {
  const page = await open(await data.user());
  await visit(page, "/activity");
  await expect(main(page).getByRole("heading", { name: "Activity" })).toBeVisible();

  await database("stop");
  await page.goto("/activity");
  await expect(page.getByText("This page didn't load")).toBeVisible({
    timeout: 10_000,
  });
  await expect(page.getByRole("navigation", { name: "Main" }).first()).toBeVisible();

  await database("start");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(
    main(page).getByRole("heading", { name: "Activity" })
  ).toBeVisible({ timeout: 10_000 });
});
