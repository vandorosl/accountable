import { expect, reseed, test } from "../fixtures";

test.beforeAll(reseed);

const usd = (cents: number) => `$${Math.round(cents / 100).toLocaleString("en-US")}`;

test("the dashboard's figures match the data (criterion 6)", async ({ page }) => {
  await page.goto("/");
  const data = await (await page.request.get("/api/dashboard")).json();
  await expect(page.getByTestId("kpi-open")).toHaveText(usd(data.headline.open_pipeline_cents));
  await expect(page.getByTestId("kpi-expected")).toHaveText(usd(data.headline.expected_revenue_cents));
  await expect(page.getByTestId("kpi-won")).toHaveText(usd(data.headline.won_this_month_cents));
  await expect(page.getByTestId("kpi-winrate")).toHaveText(`${data.headline.win_rate}%`);

  const byStage = page.getByRole("region", { name: "Pipeline by stage" });
  for (const row of data.pipeline_by_stage) {
    await expect(byStage.getByRole("row", { name: new RegExp(row.label) })).toContainText(usd(row.value_cents));
  }
  const funnel = page.getByRole("img", { name: /Funnel/ });
  for (const band of data.funnel) await expect(funnel).toContainText(usd(band.value_cents));

  const followUps = page.getByRole("region", { name: "Follow-ups" });
  await expect(followUps).toContainText(`${data.follow_up_counts.overdue} overdue`);
  await expect(followUps).toContainText(`${data.follow_up_counts.upcoming} upcoming`);
  await expect(followUps.getByRole("listitem")).toHaveCount(data.follow_ups.length);
  await expect(page.getByRole("region", { name: "Recent activity" }).getByRole("listitem")).toHaveCount(12);
});

test("charts render: a line chart, a bar chart and the funnel (criterion 7)", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Revenue won" }).locator("svg.recharts-surface")).toBeVisible();
  await expect(page.getByRole("region", { name: "Revenue won" }).locator(".recharts-area-curve")).toBeVisible();
  await expect(page.getByRole("region", { name: "Deals won and lost" }).locator(".recharts-bar-rectangle").first()).toBeVisible();
  await expect(page.getByRole("img", { name: /Funnel/ }).locator("polygon")).toHaveCount(5);
});
