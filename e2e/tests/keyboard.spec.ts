import { expect, reseed, test, toast } from "../fixtures";

test.beforeEach(reseed);

const focusIsVisible = (page: import("@playwright/test").Page) =>
  page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return false;
    const style = getComputedStyle(el);
    return el.matches(":focus-visible") && style.outlineStyle !== "none" && style.outlineWidth !== "0px";
  });

test("add a record with the keyboard only, with a visible focus (criterion 8)", async ({ page }) => {
  await page.goto("/organizations");
  await page.keyboard.press("Tab");
  // Tab until the Add button has focus.
  for (let i = 0; i < 15; i++) {
    const label = await page.evaluate(() => document.activeElement?.textContent ?? "");
    if (label.includes("Add organization")) break;
    await page.keyboard.press("Tab");
  }
  expect(await focusIsVisible(page)).toBe(true);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Add organization" }).getByLabel("Name")).toBeFocused();
  await page.keyboard.type("Keyboard Only Ltd");
  await page.keyboard.press("Enter");
  await expect(toast(page, "Organization saved")).toBeVisible();
  await expect(page.getByRole("row", { name: /Keyboard Only Ltd/ })).toBeVisible();

  // Focus returns to the button that opened the dialog.
  await expect(page.getByRole("button", { name: "Add organization" })).toBeFocused();

  // Rows open with Enter.
  await page.getByRole("row", { name: /Keyboard Only Ltd/ }).focus();
  expect(await focusIsVisible(page)).toBe(true);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Keyboard Only Ltd", level: 1 })).toBeVisible();
});

test("move a card with the keyboard: Space, arrows, Space", async ({ page }) => {
  await page.goto("/pipeline");
  const card = page.locator("article.card").filter({ hasText: "Store analytics trial" });
  await card.focus();
  expect(await focusIsVisible(page)).toBe(true);
  await page.keyboard.press("Space");
  await page.waitForTimeout(150);
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(150);
  await page.keyboard.press("Space");
  await expect(page.getByTestId("column-qualified")).toContainText("Store analytics trial");
  await page.reload();
  await expect(page.getByTestId("column-qualified")).toContainText("Store analytics trial");
});

test("move a card with its Move to menu", async ({ page }) => {
  await page.goto("/pipeline");
  await page.getByRole("button", { name: "Actions for Lab inventory starter" }).focus();
  await page.keyboard.press("Enter");
  await page.getByRole("menuitem", { name: "Proposal" }).click();
  await expect(page.getByTestId("column-proposal")).toContainText("Lab inventory starter");
  await expect(toast(page, "Lab inventory starter moved to Proposal")).toBeVisible();
});

test("Escape cancels a keyboard move", async ({ page }) => {
  await page.goto("/pipeline");
  const card = page.locator("article.card").filter({ hasText: "Bookkeeping integration" });
  await card.focus();
  await page.keyboard.press("Space");
  await page.waitForTimeout(150);
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(150);
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("column-new")).toContainText("Bookkeeping integration");
});

test("Enter on a card being moved doesn't open the deal (review I-1)", async ({ page }) => {
  await page.goto("/pipeline");
  const card = page.locator("article.card").filter({ hasText: "Store analytics trial" });
  await card.focus();
  await page.keyboard.press("Space");
  await page.waitForTimeout(150);
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(150);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(150);
  await expect(page).toHaveURL(/\/pipeline$/);
  await page.keyboard.press("Space");
  await expect(page.getByTestId("column-qualified")).toContainText("Store analytics trial");
  await expect(page).toHaveURL(/\/pipeline$/);

  // Once it's dropped, Enter opens it as usual.
  await page.locator("article.card").filter({ hasText: "Store analytics trial" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Store analytics trial", level: 1 })).toBeVisible();
});
