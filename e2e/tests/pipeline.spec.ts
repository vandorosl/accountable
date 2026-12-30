import type { Locator, Page } from "@playwright/test";
import { expect, reseed, test, toast } from "../fixtures";

test.beforeEach(reseed);

const card = (page: Page, name: string) => page.locator("article.card").filter({ hasText: name }).first();
const column = (page: Page, stage: string) => page.getByTestId(`column-${stage}`);

/** Drag with real pointer moves in steps, as dnd-kit needs. */
async function drag(page: Page, from: Locator, to: Locator, where: "top" | "center" | "bottom" = "center") {
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + 20);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 10, a.y + 30, { steps: 5 });
  const y = where === "top" ? b.y + 8 : where === "bottom" ? b.y + b.height - 8 : b.y + b.height / 2;
  await page.mouse.move(b.x + b.width / 2, y, { steps: 20 });
  await page.waitForTimeout(150);
  await page.mouse.move(b.x + b.width / 2, y + 2, { steps: 2 });
  await page.mouse.up();
}

const names = (page: Page, stage: string) => column(page, stage).locator("article.card .card-name").allTextContents();

test("drag a card to another column: stage and probability change, everywhere (criterion 4)", async ({ page }) => {
  await page.goto("/pipeline");
  await expect(page.getByTestId("count-new")).toHaveText("6");
  await drag(page, card(page, "Fleet tracking pilot"), column(page, "qualified"));
  await expect(column(page, "qualified")).toContainText("Fleet tracking pilot");
  await expect(page.getByTestId("count-new")).toHaveText("5");
  await expect(page.getByTestId("count-qualified")).toHaveText("6");
  await expect(card(page, "Fleet tracking pilot")).toContainText("20%");

  await page.reload();
  await expect(column(page, "qualified")).toContainText("Fleet tracking pilot");
  await page.goto("/deals");
  const row = page.getByRole("row", { name: /Fleet tracking pilot/ });
  await expect(row).toContainText("Qualified");
  await expect(row).toContainText("20%");
});

test("drag within a column: the card stays where it was dropped, after a reload", async ({ page }) => {
  await page.goto("/pipeline");
  const before = await names(page, "proposal");
  const last = before[before.length - 1];
  await drag(page, card(page, last), card(page, before[0]), "top");
  await expect.poll(() => names(page, "proposal")).toEqual([last, ...before.slice(0, -1)]);
  await page.reload();
  await expect.poll(() => names(page, "proposal")).toEqual([last, ...before.slice(0, -1)]);
});

test("drag to Won: probability 100%, close date today, and the dashboard changes", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("kpi-won")).toHaveText("$118,000");
  await page.goto("/pipeline");
  await drag(page, card(page, "Plant maintenance contract"), column(page, "won"));
  await expect(toast(page, "Plant maintenance contract moved to Won")).toBeVisible();
  await expect(column(page, "won")).toContainText("Plant maintenance contract");

  await card(page, "Plant maintenance contract").click();
  const details = page.getByRole("region", { name: "Details" });
  await expect(details).toContainText("100%");
  await expect(details).toContainText("Jun 15, 2026");
  await expect(page.getByRole("list", { name: "Timeline, newest first" })).toContainText("Moved from Negotiation to Won");

  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(page.getByTestId("kpi-won")).toHaveText("$303,000");
});

test("totals change as soon as the card moves, before the server answers", async ({ page }) => {
  await page.goto("/pipeline");
  await expect(page.getByTestId("open-value")).toHaveText("$1,059,000");
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/deals/*/move", async (route) => {
    await held;
    await route.continue();
  });
  await drag(page, card(page, "Multi-site support plan"), column(page, "lost"));
  // The server hasn't answered yet.
  await expect(page.getByTestId("open-value")).toHaveText("$947,000");
  await expect(page.getByTestId("value-negotiation")).toHaveText("$273,000");
  await expect(page.getByTestId("count-lost")).toHaveText("5");
  release();
  await page.reload();
  await expect(page.getByTestId("open-value")).toHaveText("$947,000");
});

test.describe("when a move can't be saved", () => {
  test.use({ allowedConsole: [/Failed to load resource/] });

  test("the board goes back and says so", async ({ page }) => {
    await page.goto("/pipeline");
    await page.route("**/api/deals/*/move", (route) => route.fulfill({ status: 500, body: "boom" }));
    await drag(page, card(page, "Warehouse scanners"), column(page, "negotiation"));
    await expect(toast(page, /The move wasn't saved/)).toBeVisible();
    await expect(column(page, "qualified")).toContainText("Warehouse scanners");
    await expect(column(page, "negotiation")).not.toContainText("Warehouse scanners");
    await expect(page.getByTestId("count-qualified")).toHaveText("5");
    // No "moved" toast for a move that wasn't saved (review I-3).
    await expect(toast(page, "Warehouse scanners moved to Negotiation")).toHaveCount(0);
  });
});

test("add a deal straight into a column, at that stage", async ({ page }) => {
  await page.goto("/pipeline");
  await page.getByRole("button", { name: "Add deal in Negotiation" }).click();
  const dialog = page.getByRole("dialog", { name: "Add deal" });
  await expect(dialog.getByLabel("Stage")).toHaveValue("negotiation");
  await expect(dialog.getByLabel("Probability (%)")).toHaveValue("70");
  await dialog.getByLabel("Name").fill("E2E column deal");
  await dialog.getByLabel("Organization").selectOption({ label: "Quillon Analytics" });
  await dialog.getByLabel("Value (USD)").fill("10000");
  await dialog.getByRole("button", { name: "Add deal" }).click();
  await expect.poll(async () => (await names(page, "negotiation"))[0]).toBe("E2E column deal");
  await expect(page.getByTestId("count-negotiation")).toHaveText("4");
  await expect(page.getByTestId("expected-negotiation")).toContainText("$276,500");
});

test("late cards stand out", async ({ page }) => {
  await page.goto("/pipeline");
  await expect(card(page, "Client document vault")).toContainText("Late");
  await expect(card(page, "Route planning licence")).not.toContainText("Late");
});

test.describe("two moves at once (review I-8)", () => {
  test.use({ allowedConsole: [/Failed to load resource/] });

  test("the first move still reports its own failure and goes back", async ({ page }) => {
    await page.goto("/pipeline");
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    let calls = 0;
    await page.route("**/api/deals/*/move", async (route) => {
      calls += 1;
      if (calls === 1) {
        await held;
        await route.fulfill({ status: 500, body: "boom" });
      } else {
        await route.continue();
      }
    });
    await drag(page, card(page, "Warehouse scanners"), column(page, "negotiation"));
    await drag(page, card(page, "Fleet tracking pilot"), column(page, "qualified"));
    await expect(toast(page, "Fleet tracking pilot moved to Qualified")).toBeVisible();
    release();
    await expect(toast(page, /Couldn't move Warehouse scanners/)).toBeVisible();
    await expect(column(page, "qualified")).toContainText("Warehouse scanners");
    await expect(column(page, "negotiation")).not.toContainText("Warehouse scanners");
    await expect(column(page, "qualified")).toContainText("Fleet tracking pilot");
  });
});
