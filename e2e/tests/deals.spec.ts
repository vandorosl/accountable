import { expect, reseed, test, toast } from "../fixtures";

test.beforeEach(reseed);

test("add, sort, edit and delete a deal, kept after a reload (criterion 2)", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  const dialog = page.getByRole("dialog", { name: "Add deal" });
  await dialog.getByLabel("Name").fill("E2E onboarding package");
  await dialog.getByLabel("Organization").selectOption({ label: "Corvid Software" });
  await dialog.getByLabel("Stage").selectOption("proposal");
  await expect(dialog.getByLabel("Probability (%)")).toHaveValue("40");
  await dialog.getByLabel("Value (USD)").fill("12,000");
  await dialog.getByRole("button", { name: "Add deal" }).click();
  await expect(toast(page, "Deal saved")).toBeVisible();
  await page.reload();
  const row = page.getByRole("row", { name: /E2E onboarding package/ });
  await expect(row).toContainText("$12,000");
  await expect(row).toContainText("40%");
  await expect(row).toContainText("$4,800");
  await expect(row).toContainText("Proposal");

  await page.getByRole("button", { name: /^Value/ }).click();
  await expect(page.getByRole("row").nth(1)).toContainText("Bookkeeping integration");

  await page.getByRole("button", { name: "Edit E2E onboarding package" }).click();
  const edit = page.getByRole("dialog", { name: "Edit deal" });
  await edit.getByLabel("Probability (%)").fill("55");
  await edit.getByRole("button", { name: "Save changes" }).click();
  await page.reload();
  await expect(page.getByRole("row", { name: /E2E onboarding package/ })).toContainText("55%");

  await page.getByRole("button", { name: "Delete E2E onboarding package" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("Its stage history will be deleted.");
  await page.getByRole("button", { name: "Delete deal" }).click();
  await page.reload();
  await expect(page.getByRole("row", { name: /E2E onboarding package/ })).toHaveCount(0);
});

test("a negative value, a probability over 100 and a missing organization are refused", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  const dialog = page.getByRole("dialog", { name: "Add deal" });
  await dialog.getByLabel("Name").fill("Bad deal");
  await dialog.getByLabel("Value (USD)").fill("-5");
  await dialog.getByLabel("Probability (%)").fill("101");
  await dialog.getByRole("button", { name: "Add deal" }).click();
  await expect(dialog.getByText("The value can't be negative.")).toBeVisible();
  await expect(dialog.getByText("Enter a probability from 0% to 100%.")).toBeVisible();
  await expect(dialog.getByText("Choose an organization.")).toBeVisible();
});

test("late deals stand out (criterion 4)", async ({ page }) => {
  await page.goto("/deals");
  for (const name of ["Showroom kiosks", "Partner portal", "Client document vault"]) {
    await expect(page.getByRole("row", { name: new RegExp(name) })).toContainText("Late");
  }
  await expect(page.getByRole("row", { name: /Fleet tracking pilot/ })).not.toContainText("Late");
});

test("search deals by any column shown (spec 6, S-2)", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("searchbox").fill("fleet tracking");
  await expect(page.getByRole("row", { name: /Fleet tracking pilot/ })).toBeVisible();
  await expect(page.getByRole("row")).toHaveCount(2);
  await page.getByRole("searchbox").fill("negotiation");
  await expect(page.getByRole("row").nth(1)).toContainText("Negotiation");
  await page.getByRole("searchbox").fill("no deal is called this");
  await expect(page.getByText(/No deals match/)).toBeVisible();
});

test("changing the stage in the edit form does what a move does (review I-4)", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "Edit Fleet tracking pilot" }).click();
  const edit = page.getByRole("dialog", { name: "Edit deal" });
  await edit.getByLabel("Stage").selectOption("won");
  await expect(edit.getByLabel("Probability (%)")).toHaveValue("100");
  await expect(edit.getByLabel("Probability (%)")).toHaveAttribute("readonly", "");
  await expect(edit.getByLabel(/Close date/)).toHaveAttribute("readonly", "");
  await edit.getByRole("button", { name: "Save changes" }).click();
  await expect(toast(page, "Deal saved")).toBeVisible();
  await expect(page.getByRole("row", { name: /Fleet tracking pilot/ })).toContainText("100%");
});

test("a deal added straight at Won closes today (spec 3.4, review I-10)", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  const dialog = page.getByRole("dialog", { name: "Add deal" });
  await dialog.getByLabel("Name").fill("E2E already won");
  await dialog.getByLabel("Organization").selectOption({ label: "Corvid Software" });
  await expect(dialog.getByLabel(/Close date/)).toHaveValue("2026-07-15");
  await dialog.getByLabel("Stage").selectOption("won");
  await expect(dialog.getByLabel(/Close date/)).toHaveValue("2026-06-15");
  await dialog.getByLabel("Value (USD)").fill("1,000");
  await dialog.getByRole("button", { name: "Add deal" }).click();
  await expect(toast(page, "Deal saved")).toBeVisible();
  await expect(page.getByRole("row", { name: /E2E already won/ })).toContainText("Jun 15, 2026");
});

test("changing to another open stage in the edit form locks the close date (spec 3.4, review N-16)", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "Edit Fleet tracking pilot" }).click();
  const edit = page.getByRole("dialog", { name: "Edit deal" });
  const closeDate = edit.getByLabel(/Close date/);
  const before = await closeDate.inputValue();
  await edit.getByLabel("Stage").selectOption("qualified");
  await expect(closeDate).toHaveAttribute("readonly", "");
  await expect(closeDate).toHaveValue(before);
});
