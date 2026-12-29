import { expect, reseed, test } from "../fixtures";

test("the reset command brings back the sample data (criterion 2)", async ({ page }) => {
  reseed();
  await page.request.post("/api/organizations", { data: { name: "Temporary Co" } });
  await page.goto("/organizations");
  await expect(page.getByText("16 organizations")).toBeVisible();
  reseed();
  await page.reload();
  await expect(page.getByText("15 organizations")).toBeVisible();
  await expect(page.getByRole("row", { name: /Temporary Co/ })).toHaveCount(0);
});
