// Turns usage_daily rows into what the dashboard shows. Pure: no I/O.
import { normalizeModelId, type CatalogEntry } from "@/lib/catalog";

export type DailyRow = { day: string; model: string; cost_usd: number; tokens: number; requests: number; unpriced: number };

export type ModelShare = { model: string; label: string; cost: number; tokens: number };

// Calendar-month window in UTC (see usage_daily), plus the same span last month
// for an apples-to-apples "vs last month".
export function monthWindow(now: Date) {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const start = new Date(Date.UTC(y, m, 1));
  const end = new Date(Date.UTC(y, m + 1, 1));
  const prevStart = new Date(Date.UTC(y, m - 1, 1));
  const elapsedMs = now.getTime() - start.getTime();
  // Clamp: day 31 of this month maps to the end of a 30-day previous month.
  const prevSameSpanEnd = new Date(Math.min(prevStart.getTime() + elapsedMs, start.getTime()));
  const daysInMonth = Math.round((end.getTime() - start.getTime()) / 86_400_000);
  const dayOfMonth = now.getUTCDate();
  return { start, end, prevStart, prevSameSpanEnd, daysInMonth, dayOfMonth };
}

export function modelLabel(raw: string, catalog: CatalogEntry[]) {
  const id = normalizeModelId(raw);
  return catalog.find((e) => e.model_id === id)?.display_name ?? id;
}

export function summarize(rows: DailyRow[], catalog: CatalogEntry[], daysInMonth: number) {
  const spend = rows.reduce((s, r) => s + Number(r.cost_usd), 0);
  const tokens = rows.reduce((s, r) => s + Number(r.tokens), 0);
  const unpriced = rows.reduce((s, r) => s + Number(r.unpriced), 0);

  // One bar per day of the month, zero-filled so gaps read as "no usage".
  const byDay = Array.from({ length: daysInMonth }, (_, i) => ({ day: i + 1, cost: 0, tokens: 0 }));
  for (const r of rows) {
    const d = byDay[Number(r.day.slice(8, 10)) - 1];
    if (d) {
      d.cost += Number(r.cost_usd);
      d.tokens += Number(r.tokens);
    }
  }

  // Snapshots of the same model ("…-20251001") collapse into one row.
  const models = new Map<string, ModelShare>();
  for (const r of rows) {
    const id = normalizeModelId(r.model);
    const m = models.get(id) ?? { model: id, label: modelLabel(r.model, catalog), cost: 0, tokens: 0 };
    m.cost += Number(r.cost_usd);
    m.tokens += Number(r.tokens);
    models.set(id, m);
  }
  const byModel = [...models.values()].sort((a, b) => b.cost - a.cost || b.tokens - a.tokens);

  return { spend, tokens, unpriced, byDay, byModel };
}

// Percent change, or null when there's nothing to compare against.
export const pctChange = (now: number, before: number) => (before > 0 ? ((now - before) / before) * 100 : null);
