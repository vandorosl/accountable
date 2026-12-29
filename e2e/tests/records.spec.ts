import { expect, reseed, test } from "../fixtures";

test.beforeAll(reseed);

test("each record page shows the records it's linked to (criterion 3)", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("row", { name: /Brightwater Logistics/ }).click();
  await expect(page.getByRole("heading", { name: "Brightwater Logistics", level: 1 })).toBeVisible();
  const contacts = page.getByRole("region", { name: "Contacts" });
  await expect(contacts.getByRole("link", { name: "Amara Okafor" })).toBeVisible();
  await expect(contacts.getByRole("link", { name: "Emeka Nwosu" })).toBeVisible();
  const deals = page.getByRole("region", { name: "Deals" });
  await expect(deals.getByRole("link", { name: "Fleet tracking pilot" })).toBeVisible();

  // One timeline combining its contacts' and deals' activities and its deals' stage changes.
  const timeline = page.getByRole("list", { name: "Timeline, newest first" });
  await expect(timeline.getByText(/on deal/).first()).toBeVisible();
  await expect(timeline.getByText(/Moved from/).first()).toBeVisible();

  await contacts.getByRole("link", { name: "Emeka Nwosu" }).click();
  await expect(page.getByRole("heading", { name: "Emeka Nwosu", level: 1 })).toBeVisible();
  await expect(page.getByRole("region", { name: "Details" }).getByRole("link", { name: "Brightwater Logistics" })).toBeVisible();
  const asMain = page.getByRole("region", { name: "Deals as main contact" });
  await expect(asMain.getByRole("link", { name: "Route planning licence" })).toBeVisible();

  await asMain.getByRole("link", { name: "Route planning licence" }).click();
  await expect(page.getByRole("heading", { name: "Route planning licence", level: 1 })).toBeVisible();
  const details = page.getByRole("region", { name: "Details" });
  await expect(details.getByRole("link", { name: "Brightwater Logistics" })).toBeVisible();
  await expect(details.getByRole("link", { name: "Emeka Nwosu" })).toBeVisible();
});

test.describe("an unknown record", () => {
  test.use({ allowedConsole: [/404 \(Not Found\)/] });

  test("says so", async ({ page }) => {
  await page.goto("/deals/99999");
    await expect(page.getByText("That deal doesn't exist. It may have been deleted.")).toBeVisible();
  });
});
