import { expect, reseed, test, toast } from "../fixtures";

test.beforeEach(reseed);

test("log a follow-up on a contact, see it on the dashboard, mark it done there (criterion 5)", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("row", { name: /Amara Okafor/ }).click();
  const log = page.getByRole("form", { name: "Log activity" });
  await log.getByText("Call", { exact: true }).click();
  await log.getByLabel("Description").fill("E2E call about renewal");
  await log.getByLabel(/Follow-up date/).fill("2026-06-20");
  await log.getByRole("button", { name: "Log activity" }).click();
  await expect(toast(page, "Activity logged")).toBeVisible();

  const first = page.getByRole("list", { name: "Timeline, newest first" }).getByRole("listitem").first();
  await expect(first).toContainText("E2E call about renewal");
  await expect(first).toContainText("Follow up Jun 20, 2026");

  await page.getByRole("link", { name: "Dashboard" }).click();
  const followUps = page.getByRole("region", { name: "Follow-ups" });
  await expect(followUps.getByText("E2E call about renewal")).toBeVisible();
  await followUps.getByRole("checkbox", { name: "Mark done: E2E call about renewal" }).check();
  await expect(followUps.getByText("E2E call about renewal")).toBeHidden();
  await toast(page, /Marked done/).locator("..").getByRole("button", { name: "Undo" }).click();
  await expect(followUps.getByText("E2E call about renewal")).toBeVisible();

  await followUps.getByRole("checkbox", { name: "Mark done: E2E call about renewal" }).check();
  await page.reload();
  await expect(followUps.getByText("E2E call about renewal")).toBeHidden();
});

test("an activity on a deal shows on its main contact's timeline", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("row", { name: /Route planning licence/ }).click();
  const log = page.getByRole("form", { name: "Log activity" });
  await log.getByLabel("Description").fill("E2E note on the deal");
  await log.getByRole("button", { name: "Log activity" }).click();
  await expect(page.getByRole("list", { name: "Timeline, newest first" })).toContainText("E2E note on the deal");

  await page.getByRole("region", { name: "Details" }).getByRole("link", { name: "Emeka Nwosu" }).click();
  const item = page.getByRole("listitem").filter({ hasText: "E2E note on the deal" });
  await expect(item).toContainText("on deal Route planning licence");
});

test("edit, mark done from the timeline, and delete an activity", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("row", { name: /Amara Okafor/ }).click();
  const log = page.getByRole("form", { name: "Log activity" });
  await log.getByLabel("Description").fill("E2E email to edit");
  await log.getByLabel(/Follow-up date/).fill("2026-06-10");
  await log.getByRole("button", { name: "Log activity" }).click();

  const item = page.getByRole("listitem").filter({ hasText: "E2E email to edit" });
  await expect(item).toContainText("Overdue");
  await item.getByRole("button", { name: /Edit activity/ }).click();
  const dialog = page.getByRole("dialog", { name: "Edit activity" });
  await dialog.getByLabel("Description").fill("E2E email, edited");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  const edited = page.getByRole("listitem").filter({ hasText: "E2E email, edited" });
  await expect(edited).toBeVisible();

  await edited.getByRole("checkbox").check();
  await expect(edited).toContainText("Done");
  await page.reload();
  await expect(page.getByRole("listitem").filter({ hasText: "E2E email, edited" })).toContainText("Done");

  await page.getByRole("listitem").filter({ hasText: "E2E email, edited" }).getByRole("button", { name: /Delete activity/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete activity" }).click();
  await expect(page.getByText("E2E email, edited")).toHaveCount(0);
});

test("a stage change appears in the deal's timeline and in recent activity", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("row", { name: /Supplier portal/ }).click();
  await page.getByLabel("Stage").selectOption("negotiation");
  await expect(toast(page, "Moved to Negotiation")).toBeVisible();
  await expect(page.getByRole("list", { name: "Timeline, newest first" }).getByRole("listitem").first()).toContainText(
    "Moved from Proposal to Negotiation",
  );
  await page.getByRole("link", { name: "Dashboard" }).click();
  const recent = page.getByRole("region", { name: "Recent activity" });
  await expect(recent.getByRole("listitem").first()).toContainText("Moved from Proposal to Negotiation");
  await expect(recent.getByRole("listitem").first()).toContainText("Supplier portal");
});
