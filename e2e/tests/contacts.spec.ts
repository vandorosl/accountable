import { expect, reseed, test, toast } from "../fixtures";

test.beforeEach(reseed);

test("status filter works together with search (criterion 3)", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("button", { name: /^Customer/ }).click();
  await expect(page.getByText("15 customer contacts")).toBeVisible();
  await page.getByRole("searchbox").fill("becker");
  await expect(page.getByText("1 of 15 customer contacts")).toBeVisible();
  await expect(page.getByRole("row", { name: /Lena Becker/ })).toBeVisible();
  await page.getByRole("button", { name: /^Lead/ }).click();
  await expect(page.getByText(/No lead contacts match/)).toBeVisible();
});

test("add, edit and delete a contact, kept after a reload (criterion 2)", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("button", { name: "Add contact" }).click();
  const dialog = page.getByRole("dialog", { name: "Add contact" });
  await dialog.getByLabel("Name").fill("Robin Tester");
  await dialog.getByLabel(/Email/).fill("Robin@Example.com");
  await dialog.getByLabel("Status").selectOption("qualified");
  await dialog.getByLabel(/Organization/).selectOption({ label: "Corvid Software" });
  await dialog.getByRole("button", { name: "Add contact" }).click();
  await expect(toast(page, "Contact saved")).toBeVisible();
  await page.reload();
  const row = page.getByRole("row", { name: /Robin Tester/ });
  await expect(row).toContainText("robin@example.com");
  await expect(row).toContainText("Corvid Software");
  await expect(row).toContainText("Qualified");

  await page.getByRole("button", { name: "Edit Robin Tester" }).click();
  await page.getByRole("dialog", { name: "Edit contact" }).getByLabel("Status").selectOption("customer");
  await page.getByRole("button", { name: "Save changes" }).click();
  await page.reload();
  await expect(page.getByRole("row", { name: /Robin Tester/ })).toContainText("Customer");

  await page.getByRole("button", { name: "Delete Robin Tester" }).click();
  await page.getByRole("button", { name: "Delete contact" }).click();
  await page.reload();
  await expect(page.getByRole("row", { name: /Robin Tester/ })).toHaveCount(0);
});

test.describe("a duplicate email", () => {
  // The server answers 409, which Chrome itself logs as a failed request.
  test.use({ allowedConsole: [/409 \(Conflict\)/] });

  test("or a malformed one is refused next to the field", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("button", { name: "Add contact" }).click();
  const dialog = page.getByRole("dialog", { name: "Add contact" });
  await dialog.getByLabel("Name").fill("Dup Person");
  await dialog.getByLabel(/Email/).fill("not-an-email");
  await dialog.getByRole("button", { name: "Add contact" }).click();
  await expect(dialog.getByText("Enter an email address like name@company.com.")).toBeVisible();
  await dialog.getByLabel(/Email/).fill("AMARA.okafor@brightwaterlogistics.example");
  await dialog.getByRole("button", { name: "Add contact" }).click();
  await expect(dialog.getByText("Another contact already uses this email.")).toBeVisible();
    await expect(dialog.getByLabel(/Email/)).toHaveAttribute("aria-invalid", "true");
  });
});

test("deleting a contact keeps its deals, with no main contact", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("button", { name: "Delete Emeka Nwosu" }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toContainText("The 2 deals it's the main contact of will be kept, with no main contact.");
  await confirm.getByRole("button", { name: "Delete contact" }).click();
  await expect(confirm).toBeHidden();
  await page.goto("/deals");
  await page.getByRole("row", { name: /Route planning licence/ }).click();
  await expect(page.getByText("No main contact")).toBeVisible();
});

test("sort contacts by name, both ways (spec 6)", async ({ page }) => {
  const contacts: { name: string }[] = await (await page.request.get("/api/contacts")).json();
  const names = contacts.map((c) => c.name).sort((a, b) => a.localeCompare(b));
  await page.goto("/contacts");
  await page.getByRole("button", { name: /^Name/ }).click();
  const first = page.getByRole("row").nth(1);
  // One click sorts one way, the next the other: the first row swaps between the two ends.
  const ends = [names[0], names[names.length - 1]];
  await expect(first).toContainText(new RegExp(`${ends[0]}|${ends[1]}`));
  const firstText = (await first.textContent()) ?? "";
  const other = firstText.includes(ends[0]) ? ends[1] : ends[0];
  await page.getByRole("button", { name: /^Name/ }).click();
  await expect(page.getByRole("row").nth(1)).toContainText(other);
});
