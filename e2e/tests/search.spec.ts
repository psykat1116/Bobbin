/**
 * @file search.spec.ts
 * @brief Tests searching threads, and the order of people and communities.
 */

import { card, expect, main, test, unique, visit } from "../fixtures";

test("searching threads", async ({ open, data }) => {
  const author = await data.user("Tom");
  const word = unique("railway").replace(" ", "");
  const older = await data.thread(author, {
    text: `Old maps of the ${word}`,
    minutesAgo: 5,
  });
  const reply = await data.thread(author, {
    text: `The ${word.toUpperCase()} has new MAPS`,
    parent: older,
  });
  await data.thread(author, { text: `Only the ${word}` });

  const page = await open(await data.user());
  await visit(page, "/search");
  await page.getByRole("link", { name: "Threads", exact: true }).last().click();
  const box = page.getByRole("searchbox", { name: "Search threads" });
  await box.fill(`map ${word}`);
  await box.press("Enter");
  const articles = main(page).getByRole("article");
  await expect(articles).toHaveCount(2);
  await expect(articles.first()).toContainText(reply.text);
  await expect(articles.last()).toContainText(older.text);

  await main(page).getByRole("link", { name: "People" }).click();
  await expect(main(page)).toContainText(`No one matches "map ${word}"`);
});

test("special characters are only text", async ({ open, data }) => {
  const text = unique("50% off (really) .*");
  await data.thread(await data.user("Tom"), { text });
  const page = await open(await data.user());
  await visit(
    page,
    `/search?type=threads&q=${encodeURIComponent(`(really) .* ${text.slice(-8)}`)}`
  );
  await expect(card(page, text)).toBeVisible();
  await visit(page, `/search?type=threads&q=${unique("[a-z]+").replace(" ", "")}`);
  await expect(main(page)).toContainText("No thread matches");
});

test("long results grow while scrolling", async ({ open, data }) => {
  const author = await data.user("Tom");
  const word = unique("many").replace(" ", "");
  for (let i = 0; i < 35; i++) await data.thread(author, { text: `${word} ${i}` });
  const page = await open(await data.user());
  await visit(page, `/search?type=threads&q=${word}`);
  const articles = main(page).getByRole("article");
  await expect(articles).toHaveCount(30);
  await articles.last().scrollIntoViewIfNeeded();
  await expect(articles).toHaveCount(35);
});

test("people and communities are newest first", async ({ open, data }) => {
  const name = unique("Order").replace(" ", "");
  const people = [];
  for (let i = 0; i < 3; i++) people.push(await data.user(name));
  const communities = [];
  for (let i = 0; i < 3; i++) {
    const community = await data.community([people[0]]);
    await data.communities.updateOne(
      { _id: community._id },
      { $set: { name: `${name} ${i}` } }
    );
    communities.push(`${name} ${i}`);
  }
  // Stored order is oldest first, so only sorting can turn it around
  const page = await open(await data.user());
  await visit(page, `/search?q=${name}`);
  await expect(
    main(page).getByRole("link", { name: new RegExp(`${name}.*@`) })
  ).toContainText(people.map((person) => person.name).reverse());
  await visit(page, `/communities?q=${name}`);
  await expect(
    main(page).getByRole("link", { name: new RegExp(name) })
  ).toContainText(communities.reverse());
});
