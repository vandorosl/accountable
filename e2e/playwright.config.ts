import { defineConfig } from "@playwright/test";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");

/** The tests run against their own database, with a fixed "today", so they never touch your data. */
export const E2E_ENV = {
  ACCOUNTABLE_DB: path.join(here, ".tmp", "e2e.db"),
  ACCOUNTABLE_TODAY: "2026-06-15",
};

export default defineConfig({
  testDir: "./tests",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  reporter: process.env.CI ? "github" : [["list"]],
  use: {
    baseURL: "http://localhost:5273",
    channel: "chrome",
    viewport: { width: 1440, height: 960 },
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "uv run python -m accountable.seed && uv run uvicorn accountable.main:app --port 8100",
      cwd: root,
      url: "http://127.0.0.1:8100/api/meta",
      env: E2E_ENV,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: "npx vite --port 5273 --strictPort --bypass-lock",
      cwd: path.join(root, "frontend"),
      url: "http://localhost:5273",
      env: { ACCOUNTABLE_API_PORT: "8100" },
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
