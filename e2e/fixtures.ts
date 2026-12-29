import { test as base, expect, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { E2E_ENV } from "./playwright.config";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** Put the sample data back, the way `npm run seed` does, in the test database. */
export function reseed() {
  execFileSync("uv", ["run", "python", "-m", "accountable.seed"], {
    cwd: root,
    env: { ...process.env, ...E2E_ENV },
    stdio: "pipe",
    shell: process.platform === "win32",
  });
}

/** Empty every table, for testing empty screens. */
export function emptyDatabase() {
  execFileSync("uv", ["run", "python", "-c", "from accountable.db import recreate_database; recreate_database(seed=False)"], {
    cwd: root,
    env: { ...process.env, ...E2E_ENV },
    stdio: "pipe",
    shell: process.platform === "win32",
  });
}

type Fixtures = { consoleErrors: string[]; allowedConsole: RegExp[] };

/** Every test fails if anything unexpected reaches the browser console (spec Q-5). */
export const test = base.extend<Fixtures>({
  allowedConsole: [[], { option: true }],
  consoleErrors: [
    async ({ page, allowedConsole }, use) => {
      const errors: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() !== "error" && msg.type() !== "warning") return;
        const text = msg.text();
        if (allowedConsole.some((re) => re.test(text))) return;
        errors.push(`${msg.type()}: ${text}`);
      });
      page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
      await use(errors);
      expect(errors, "browser console").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** The toast region; messages are checked here. */
export const toast = (page: Page, text: string | RegExp) => page.getByRole("region", { name: /Notifications/ }).getByText(text);

export async function openTableRow(page: Page, name: string) {
  await page.getByRole("row").filter({ hasText: name }).first().click();
}
