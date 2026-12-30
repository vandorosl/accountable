// Runs every level of tests, even after one fails, then exits non-zero if any failed.
import { spawnSync } from "node:child_process";

const levels = [
  ["Frontend unit tests (Vitest)", "npm", ["run", "test:unit"]],
  ["Backend unit tests (pytest)", "npm", ["run", "test:api"]],
  ["End-to-end tests (Playwright)", "npm", ["run", "test:e2e"]],
];

const results = levels.map(([name, cmd, args]) => {
  console.log(`\n=== ${name} ===\n`);
  const run = spawnSync(cmd, args, { stdio: "inherit", shell: process.platform === "win32" });
  return { name, ok: run.status === 0 };
});

console.log("\n=== Summary ===");
for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name}`);
const failed = results.filter((r) => !r.ok).length;
console.log(failed ? `\n${failed} of ${results.length} test levels failed.` : "\nAll test levels passed.");
process.exit(failed ? 1 : 0);
