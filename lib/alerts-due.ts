// Which alerts a budget is due this month. Pure, so it's unit-tested;
// lib/alerts.ts dedupes them against budget_alerts and sends the emails.
export type DueAlert = { kind: "threshold" | "forecast"; period: string; threshold: number };

export function alertsDue(v: {
  budget: { alert_thresholds: (number | string)[] };
  forecast: { spent: number; asIs: number };
  cap: number;
  window: { start: Date };
}): DueAlert[] {
  if (!(v.cap > 0)) return [];
  const month = v.window.start.toISOString().slice(0, 7);
  const crossed = v.budget.alert_thresholds
    .map(Number)
    .filter((t) => t > 0 && v.forecast.spent >= t * v.cap)
    .sort((a, b) => a - b);
  // Only the highest threshold crossed: a jump from 50% to 110% sends one email, not two.
  const top = crossed.at(-1);
  const out: DueAlert[] = top != null ? [{ kind: "threshold", period: month, threshold: top }] : [];
  // Forecast warning: only while still under the cap (once over, the threshold email covers it).
  if (v.forecast.spent < v.cap && v.forecast.asIs > v.cap) out.push({ kind: "forecast", period: `forecast:${month}`, threshold: 1 });
  return out;
}
