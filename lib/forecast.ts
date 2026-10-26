// Budget status and the two-sided month-end forecast (spec §3, §9). Pure.
//
// as-is    = spent so far + (daily rate over the trailing 7 days) × days left
// if-fixed = as-is − (open findings' est. weekly savings) × weeks left
//
// The rate uses a trailing week rather than month-to-date so a team that just
// changed its habits sees that reflected quickly.

export const TRAILING_DAYS = 7;
const DAY = 86_400_000;

export type ScopeRow = { day: string; project: string | null; developer_id: string | null; cost_usd: number; tokens: number };
export type BudgetScope = { scope: "workspace" | "project" | "developer"; scope_value: string | null };
export type Metric = "usd" | "tokens";

export const inScope = (r: { project: string | null; developer_id: string | null }, b: BudgetScope) =>
  b.scope === "workspace" ||
  (b.scope === "project" && (r.project ?? "__none") === b.scope_value) ||
  (b.scope === "developer" && r.developer_id === b.scope_value);

export function forecast(opts: {
  rows: ScopeRow[]; // must cover [monthStart − TRAILING_DAYS, now]
  budget: BudgetScope;
  metric: Metric;
  cap: number;
  weeklySavingsUsd: number; // open findings in scope; ignored for token budgets
  monthStart: Date;
  monthEnd: Date;
  now: Date;
}) {
  const { rows, budget, metric, cap, monthStart, monthEnd, now } = opts;
  const val = (r: ScopeRow) => Number(metric === "usd" ? r.cost_usd : r.tokens);
  const dayMs = (d: string) => Date.parse(`${d}T00:00:00Z`);

  const scoped = rows.filter((r) => inScope(r, budget));
  const spent = scoped.filter((r) => dayMs(r.day) >= monthStart.getTime()).reduce((s, r) => s + val(r), 0);

  // Trailing window = exactly the last 7×24h. Rows are whole UTC days, so the
  // day the window starts in only counts for the part inside the window.
  // (Today's row already holds just the spend so far, so it counts in full.)
  const windowStart = now.getTime() - TRAILING_DAYS * DAY;
  const trailing = scoped.reduce((s, r) => {
    const start = dayMs(r.day);
    const end = Math.min(start + DAY, now.getTime());
    if (end <= windowStart || end <= start) return s;
    const weight = (end - Math.max(start, windowStart)) / (end - start);
    return s + val(r) * weight;
  }, 0);
  const rate = trailing / TRAILING_DAYS;

  const daysLeft = Math.max(0, (monthEnd.getTime() - now.getTime()) / DAY);
  const asIs = spent + rate * daysLeft;
  const savings = metric === "usd" ? opts.weeklySavingsUsd * (daysLeft / 7) : 0;
  // Fixes can't undo money already spent, and can't save more than the projection.
  const ifFixed = Math.max(spent, asIs - savings);

  const status = spent >= cap ? "over" : asIs > cap ? "at_risk" : "ok";
  return {
    spent,
    rate,
    asIs,
    ifFixed,
    daysLeft,
    pctUsed: cap > 0 ? spent / cap : 0,
    pctForecastOver: cap > 0 ? (asIs - cap) / cap : 0,
    status: status as "ok" | "at_risk" | "over",
    // Cumulative series for the chart: actual through today, both projections after.
    series: buildSeries(scoped, val, monthStart, monthEnd, now, asIs, ifFixed),
  };
}

// Projection lines run straight from today's actual to the month-end figures
// above, so the chart always ends exactly on the numbers shown beside it.
function buildSeries(
  rows: ScopeRow[],
  val: (r: ScopeRow) => number,
  monthStart: Date,
  monthEnd: Date,
  now: Date,
  asIsEnd: number,
  ifFixedEnd: number,
) {
  const days = Math.round((monthEnd.getTime() - monthStart.getTime()) / DAY);
  const today = Math.floor((now.getTime() - monthStart.getTime()) / DAY); // 0-based
  const perDay = new Array(days).fill(0);
  for (const r of rows) {
    const i = Math.floor((Date.parse(`${r.day}T00:00:00Z`) - monthStart.getTime()) / DAY);
    if (i >= 0 && i < days) perDay[i] += val(r);
  }
  const out: { day: number; actual: number | null; asIs: number | null; ifFixed: number | null }[] = [];
  let cum = 0;
  for (let i = 0; i <= Math.min(today, days - 1); i++) {
    cum += perDay[i];
    // Projections start at today's point so the lines connect.
    out.push({ day: i + 1, actual: cum, asIs: i === today ? cum : null, ifFixed: i === today ? cum : null });
  }
  const future = days - 1 - today;
  for (let k = 1; k <= future; k++) {
    out.push({
      day: today + 1 + k,
      actual: null,
      asIs: cum + ((asIsEnd - cum) * k) / future,
      ifFixed: cum + ((ifFixedEnd - cum) * k) / future,
    });
  }
  return out;
}
