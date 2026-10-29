import { STALE } from "./thresholds";
import { floorUsd, round2, type Finding, type RuleContext } from "./types";

// A session left open, then resumed after a long idle gap, that ends up a big
// share of its developer's spend. Spend after the first long gap is the
// estimated waste: the resumed context is rebuilt and re-billed.
export function staleSession(ctx: RuleContext): Finding[] {
  const devSpend = new Map<string, number>();
  for (const s of ctx.sessions) devSpend.set(s.developerId ?? "", (devSpend.get(s.developerId ?? "") ?? 0) + s.cost);

  const out: Finding[] = [];
  for (const s of ctx.sessions) {
    if (s.cost < floorUsd(ctx, "stale_session", STALE.minSessionCostUsd) || s.reqs.length < 2) continue;
    const spanH = (s.reqs[s.reqs.length - 1].ts - s.reqs[0].ts) / 3_600_000;
    if (spanH < STALE.minSpanHours) continue;

    let gapIdx = -1;
    let maxGapMin = 0;
    for (let i = 1; i < s.reqs.length; i++) {
      const gap = (s.reqs[i].ts - s.reqs[i - 1].ts) / 60_000;
      if (gap > maxGapMin) maxGapMin = gap;
      if (gapIdx < 0 && gap >= STALE.minIdleGapMinutes) gapIdx = i;
    }
    if (gapIdx < 0) continue;

    const share = s.cost / (devSpend.get(s.developerId ?? "") || s.cost);
    if (share < STALE.minShareOfDeveloperSpend) continue;

    const afterGap = s.reqs.slice(gapIdx).reduce((sum, r) => sum + r.cost, 0);
    out.push({
      ruleId: "stale_session",
      severity: share >= STALE.highShareOfDeveloperSpend ? "high" : "medium",
      subjectType: "session",
      subjectId: s.id,
      params: {
        project: s.project,
        developerId: s.developerId,
        sharePct: Math.round(share * 100),
        spanHours: Math.round(spanH * 10) / 10,
        idleHours: Math.round((maxGapMin / 60) * 10) / 10,
        sessionCostUsd: round2(s.cost),
      },
      estWeeklySavingsUsd: round2(afterGap),
      fixKind: "recommend", // closing a session might lose in-progress work
      dedupeKey: `stale_session:${s.id}`,
    });
  }
  return out;
}
