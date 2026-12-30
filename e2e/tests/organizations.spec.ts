import { expect, reseed, test, toast } from "../fixtures";

test.beforeEach(reseed);

test("add, search, sort, edit and delete an organization, each kept after a reload (criterion 2)", async ({ page }) => {
  await page.goto("/organizations");

  await page.getByRole("button", { name: "Add organization" }).click();
  const dialog = page.getByRole("dialog", { name: "Add organization" });
  await dialog.getByLabel("Name").fill("Zenith Test Co");
  await dialog.getByLabel(/Industry/).fill("Testing");
  await dialog.getByRole("button", { name: "Add organization" }).click();
  await expect(toast(page, "Organization saved")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("row", { name: /Zenith Test Co/ })).toBeVisible();
  await expect(page.getByText("16 organizations")).toBeVisible();

  await page.getByRole("searchbox").fill("zenith");
  await expect(page.getByText("1 of 16 organizations")).toBeVisible();
  await page.getByRole("searchbox").fill("");

  await page.getByRole("button", { name: /^Name/ }).click(); // already ascending, so this reverses
  await expect(page.getByRole("row").nth(1)).toContainText("Zenith Test Co");

  await page.getByRole("button", { name: "Edit Zenith Test Co" }).click();
  const edit = page.getByRole("dialog", { name: "Edit organization" });
  await edit.getByLabel("Name").fill("Zenith Testing Group");
  await edit.getByRole("button", { name: "Save changes" }).click();
  await page.reload();
  await expect(page.getByRole("row", { name: /Zenith Testing Group/ })).toBeVisible();

  await page.getByRole("button", { name: "Delete Zenith Testing Group" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete organization" }).click();
  await expect(toast(page, "Organization deleted")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("row", { name: /Zenith/ })).toHaveCount(0);
});

test("a blank name is refused next to the field", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  const dialog = page.getByRole("dialog", { name: "Add organization" });
  await dialog.getByLabel("Name").fill("   ");
  await dialog.getByRole("button", { name: "Add organization" }).click();
  await expect(dialog.getByText("Enter the organization's name.")).toBeVisible();
  await expect(dialog).toBeVisible();
});

test("deleting an organization says what happens, and keeps its contacts and deals", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Delete Brightwater Logistics" }).click();
  const confirm = page.getByRole("alertdialog", { name: "Delete organization?" });
  await expect(confirm).toContainText("Its 3 contacts and 2 deals will be kept, with no organization.");
  await confirm.getByRole("button", { name: "Delete organization" }).click();
  await expect(confirm).toBeHidden();

  await page.goto("/deals");
  await expect(page.getByRole("row", { name: /Fleet tracking pilot/ })).toContainText("No organization");
  await page.goto("/contacts");
  await expect(page.getByRole("row", { name: /Amara Okafor/ })).toContainText("No organization");
});

test("a website without https:// still links to the site (review I-7)", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  const dialog = page.getByRole("dialog", { name: "Add organization" });
  await dialog.getByLabel("Name").fill("Bare Domain Ltd");
  await dialog.getByLabel(/Website/).fill("baredomain.example");
  await dialog.getByRole("button", { name: "Add organization" }).click();
  await expect(toast(page, "Organization saved")).toBeVisible();
  await page.getByRole("row", { name: /Bare Domain Ltd/ }).click();
  await expect(page.getByRole("link", { name: "baredomain.example" })).toHaveAttribute("href", "https://baredomain.example");
});
