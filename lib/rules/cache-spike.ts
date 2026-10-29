import { findEntry } from "@/lib/catalog";
import { CACHE_SPIKE, LOOKBACK_DAYS } from "./thresholds";
import { floorUsd, median, round2, type Finding, type RuleContext } from "./types";

const dayOf = (ts: number) => new Date(ts).toISOString().slice(0, 10);

// A completed day whose cost jumped well above the trailing median, driven
// mostly by cache reads/writes rather than input/output tokens.
export function cacheSpike(ctx: RuleContext): Finding[] {
  const today = ctx.now.toISOString().slice(0, 10);
  const lookbackStart = dayOf(ctx.now.getTime() - LOOKBACK_DAYS * 86_400_000);

  // Cache cost per day, priced from the catalog (writes at the 1h rate, which
  // is what Claude Code uses — see priceRequest).
  const cacheCost = new Map<string, number>();
  for (const s of ctx.sessions) {
    for (const r of s.reqs) {
      const e = findEntry(ctx.catalog, r.model, new Date(r.ts));
      if (!e) continue;
      const c = (r.cacheRead * e.price_cache_read + r.cacheCreation * e.price_cache_write_1h) / 1_000_000;
      cacheCost.set(dayOf(r.ts), (cacheCost.get(dayOf(r.ts)) ?? 0) + c);
    }
  }

  const costByDay = new Map(ctx.daily.map((d) => [d.day, d.cost]));
  const out: Finding[] = [];
  for (const { day, cost } of ctx.daily) {
    // Completed days inside the lookback only: today is still in progress.
    if (day >= today || day < lookbackStart || cost < floorUsd(ctx, "cache_spike", CACHE_SPIKE.minDayCostUsd)) continue;

    const base: number[] = [];
    for (let i = 1; i <= CACHE_SPIKE.baselineDays; i++) {
      const prior = dayOf(Date.parse(day) - i * 86_400_000);
      base.push(costByDay.get(prior) ?? 0);
    }
    if (base.filter((c) => c > 0).length < CACHE_SPIKE.minBaselineDaysWithUsage) continue;
    const med = median(base);
    if (med <= 0) continue;
    const multiple = cost / med;
    const share = (cacheCost.get(day) ?? 0) / cost;
    if (multiple < CACHE_SPIKE.minMultipleOfMedian || share < CACHE_SPIKE.minCacheShare) continue;

    out.push({
      ruleId: "cache_spike",
      severity: multiple >= CACHE_SPIKE.highMultipleOfMedian ? "high" : "medium",
      subjectType: "day",
      subjectId: day,
      params: { day, dayCostUsd: round2(cost), medianUsd: round2(med), multiple: Math.round(multiple * 10) / 10, cacheSharePct: Math.round(share * 100) },
      // The excess over a normal day, if the same pattern repeats once a week.
      estWeeklySavingsUsd: round2(cost - med),
      fixKind: "recommend",
      dedupeKey: `cache_spike:${day}`,
    });
  }
  return out;
}
