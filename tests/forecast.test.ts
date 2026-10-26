import { expect, test } from "vitest";
import { forecast, type ScopeRow } from "@/lib/forecast";

// October 2026: 31 days. "Now" = noon on the 21st → 10.5 days left.
const monthStart = new Date("2026-10-01T00:00:00Z");
const monthEnd = new Date("2026-11-01T00:00:00Z");
const now = new Date("2026-10-21T12:00:00Z");

// A steady $100/day split across two projects. Today (the 21st) is half over,
// so its row holds half a day of spend — as real data would. Plus a late
// September row: outside the month, and outside the trailing window.
const rows: ScopeRow[] = [];
for (let d = 1; d <= 21; d++) {
  const day = `2026-10-${String(d).padStart(2, "0")}`;
  const f = d === 21 ? 0.5 : 1;
  rows.push({ day, project: "payments", developer_id: "dev-a", cost_usd: 60 * f, tokens: 600_000 * f });
  rows.push({ day, project: "growth", developer_id: "dev-b", cost_usd: 40 * f, tokens: 400_000 * f });
}
rows.push({ day: "2026-09-30", project: "payments", developer_id: "dev-a", cost_usd: 999, tokens: 0 });

const base = { rows, metric: "usd" as const, monthStart, monthEnd, now };

test("as-is = month-to-date + trailing-7-day rate × days left", () => {
  const f = forecast({ ...base, budget: { scope: "workspace", scope_value: null }, cap: 3000, weeklySavingsUsd: 0 });
  // Window Oct 14 12:00 → Oct 21 12:00: half of the 14th + 15th–20th + today so far
  // = $50 + $600 + $50 = $700 over 7 days → exactly the true $100/day.
  expect(f.spent).toBe(2050); // September excluded
  expect(f.rate).toBeCloseTo(100, 6);
  expect(f.daysLeft).toBeCloseTo(10.5, 6);
  expect(f.asIs).toBeCloseTo(3100, 6);
  expect(f.status).toBe("at_risk");
  expect(f.pctUsed).toBeCloseTo(2050 / 3000, 6);
});

test("if-fixed subtracts weekly savings for the weeks left, never below what's spent", () => {
  const f = forecast({ ...base, budget: { scope: "workspace", scope_value: null }, cap: 3000, weeklySavingsUsd: 140 });
  expect(f.ifFixed).toBeCloseTo(f.asIs - 140 * (10.5 / 7), 6); // −$210
  const huge = forecast({ ...base, budget: { scope: "workspace", scope_value: null }, cap: 3000, weeklySavingsUsd: 1e6 });
  expect(huge.ifFixed).toBe(huge.spent);
});

test("project and developer scopes only count their own rows", () => {
  const p = forecast({ ...base, budget: { scope: "project", scope_value: "growth" }, cap: 1000, weeklySavingsUsd: 0 });
  expect(p.spent).toBe(820);
  expect(p.status).toBe("at_risk");
  const d = forecast({ ...base, budget: { scope: "developer", scope_value: "dev-a" }, cap: 1000, weeklySavingsUsd: 0 });
  expect(d.spent).toBe(1230);
  expect(d.status).toBe("over");
});

test("token budgets forecast tokens and ignore dollar savings", () => {
  const f = forecast({ ...base, metric: "tokens", budget: { scope: "workspace", scope_value: null }, cap: 50e6, weeklySavingsUsd: 500 });
  expect(f.spent).toBe(20.5e6);
  expect(f.ifFixed).toBe(f.asIs);
  expect(f.status).toBe("ok");
});

test("chart series: actual through today, projections ending exactly on the forecast", () => {
  const f = forecast({ ...base, budget: { scope: "workspace", scope_value: null }, cap: 3000, weeklySavingsUsd: 140 });
  expect(f.series).toHaveLength(31);
  expect(f.series[20]).toMatchObject({ day: 21, actual: 2050, asIs: 2050, ifFixed: 2050 });
  expect(f.series[21].actual).toBeNull();
  expect(f.series[30].asIs).toBeCloseTo(f.asIs, 6);
  expect(f.series[30].ifFixed).toBeCloseTo(f.ifFixed, 6);
});
