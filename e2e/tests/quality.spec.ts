import { emptyDatabase, expect, reseed, test } from "../fixtures";

const SCREENS: [string, string][] = [
  ["/", "Revenue won"],
  ["/organizations", "15 organizations"],
  ["/contacts", "40 contacts"],
  ["/deals", "30 deals"],
  ["/pipeline", "Plant maintenance contract"],
  ["/organizations/1", "Timeline"],
  ["/contacts/1", "Log activity"],
  ["/deals/1", "Expected revenue (USD)"],
];

test.describe("with the sample data", () => {
  test.beforeAll(reseed);

  test("every screen shows its content within a second (criterion 8)", async ({ page }) => {
    // Warm up the development server's module cache first; that isn't what a user waits for.
    for (const [path] of SCREENS) await page.goto(path);
    for (const [path, text] of SCREENS) {
      const start = Date.now();
      await page.goto(path);
      await expect(page.getByText(text).first()).toBeVisible();
      const ms = Date.now() - start;
      expect(ms, `${path} took ${ms}ms`).toBeLessThan(1000);
    }
  });

  test("moving between screens is quick", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("Revenue won")).toBeVisible();
    const nav = page.getByRole("navigation", { name: "Sections" });
    for (const [label, text] of [["Pipeline", "Plant maintenance contract"], ["Deals", "30 deals"], ["Contacts", "40 contacts"]]) {
      const start = Date.now();
      await nav.getByRole("link", { name: label }).click();
      await expect(page.getByText(text).first()).toBeVisible();
      expect(Date.now() - start).toBeLessThan(1000);
    }
  });
});

test.describe("when a save fails", () => {
  test.use({ allowedConsole: [/Failed to load resource/] });
  test.beforeAll(reseed);

  test("the form stays open with what was typed, and says so (criterion 8)", async ({ page }) => {
    await page.goto("/organizations");
    await page.route("**/api/organizations", (route) => (route.request().method() === "POST" ? route.abort() : route.continue()));
    await page.getByRole("button", { name: "Add organization" }).click();
    const dialog = page.getByRole("dialog", { name: "Add organization" });
    await dialog.getByLabel("Name").fill("Never saved Inc");
    await dialog.getByRole("button", { name: "Add organization" }).click();
    await expect(dialog.getByRole("alert").filter({ hasText: "Couldn't save the organization" })).toBeVisible();
    await expect(dialog.getByLabel("Name")).toHaveValue("Never saved Inc");
  });
});

test.describe("with no data", () => {
  test.beforeAll(emptyDatabase);
  test.afterAll(reseed);

  test("empty screens look intentional and invite the first record", async ({ page }) => {
    await page.goto("/organizations");
    await expect(page.getByText("No organizations yet. Add the first company you work with.")).toBeVisible();
    await page.goto("/contacts");
    await expect(page.getByText("No contacts yet. Add the first person you deal with.")).toBeVisible();
    await page.goto("/deals");
    await expect(page.getByText("No deals yet. Add the first sale you're working on.")).toBeVisible();
    await page.goto("/pipeline");
    await expect(page.getByText("No deals yet. Add one, and it shows up here as a card.")).toBeVisible();
    await expect(page.getByText("No deals in Proposal yet.")).toBeVisible();
    await page.goto("/");
    await expect(page.getByText("Nothing to follow up in the next two weeks.")).toBeVisible();
    await expect(page.getByText("Nothing has happened yet. Log an activity to see it here.")).toBeVisible();
    // Every empty dashboard panel offers a way to add what it would show (spec Q-3).
    for (const panel of ["Revenue won", "Pipeline by stage", "Funnel", "Deals won and lost"]) {
      await expect(page.getByRole("region", { name: panel }).getByRole("button", { name: "Add deal" })).toBeVisible();
    }
    for (const panel of ["Follow-ups", "Recent activity"]) {
      await expect(page.getByRole("region", { name: panel }).getByRole("button", { name: "Log activity" })).toBeVisible();
    }
    await page.getByRole("region", { name: "Funnel" }).getByRole("button", { name: "Add deal" }).click();
    await expect(page.getByRole("dialog", { name: "Add deal" })).toBeVisible();
    await expect(page.getByTestId("kpi-winrate")).toHaveText("–");
  });
});
