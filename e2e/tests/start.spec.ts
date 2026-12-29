import { expect, reseed, test } from "../fixtures";

test.beforeAll(reseed);

test("opens on the dashboard with sample data on every screen (criterion 1)", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Dashboard", level: 1 })).toBeVisible();
  await expect(page.getByTestId("kpi-open")).toHaveText("$1,059,000");
  await expect(page.getByRole("link", { name: /6 follow-ups overdue/ })).toBeVisible();

  const nav = page.getByRole("navigation", { name: "Sections" });
  await nav.getByRole("link", { name: "Organizations" }).click();
  await expect(page.getByText("15 organizations")).toBeVisible();
  await nav.getByRole("link", { name: "Contacts" }).click();
  await expect(page.getByText("40 contacts")).toBeVisible();
  await nav.getByRole("link", { name: "Deals" }).click();
  await expect(page.getByText("30 deals")).toBeVisible();
  await nav.getByRole("link", { name: "Pipeline" }).click();
  await expect(page.getByTestId("count-new")).toHaveText("6");
  await expect(page.getByTestId("count-won")).toHaveText("8");

  await page.goBack();
  await expect(page).toHaveURL(/\/deals$/);
});
