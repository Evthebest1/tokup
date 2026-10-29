import { findEntry } from "@/lib/catalog";
import { RESEND } from "./thresholds";
import { floorUsd, round2, type Finding, type RuleContext } from "./types";

// A session repeatedly sending a large prompt that isn't served from cache.
// Savings: every repeat after the first, re-priced at the cache-read rate.
export function contextResend(ctx: RuleContext): Finding[] {
  const out: Finding[] = [];
  for (const s of ctx.sessions) {
    let repeats = 0;
    let waste = 0;
    let largest = 0;
    for (const r of s.reqs) {
      const uncached = r.input + r.cacheCreation;
      const prompt = uncached + r.cacheRead;
      if (uncached < RESEND.minUncachedPromptTokens || r.cacheRead / prompt >= RESEND.maxCacheHitShare) continue;
      repeats += 1;
      largest = Math.max(largest, uncached);
      if (repeats === 1) continue; // the first send is unavoidable
      const e = findEntry(ctx.catalog, r.model, new Date(r.ts));
      if (e) waste += (r.input * (e.price_input - e.price_cache_read) + r.cacheCreation * (e.price_cache_write_1h - e.price_cache_read)) / 1_000_000;
    }
    if (repeats < RESEND.minRepeats || waste < floorUsd(ctx, "context_resend", RESEND.minSavingsUsd)) continue;
    out.push({
      ruleId: "context_resend",
      severity: repeats >= RESEND.highRepeats ? "high" : "medium",
      subjectType: "session",
      subjectId: s.id,
      params: { project: s.project, developerId: s.developerId, repeats, tokensK: Math.round(largest / 1000) },
      estWeeklySavingsUsd: round2(waste),
      fixKind: "recommend",
      dedupeKey: `context_resend:${s.id}`,
    });
  }
  return out;
}
