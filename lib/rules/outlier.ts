import { OUTLIER } from "./thresholds";
import { floorUsd, median, round2, type Finding, type RuleContext } from "./types";

// The week's most expensive session that no other rule explains, when it
// stands far above the typical one — surfaced even without a root cause so
// nothing expensive goes unnoticed. `explained` = sessions another rule flagged.
export function outlierTask(ctx: RuleContext, explained: Set<string>): Finding[] {
  if (ctx.sessions.length < OUTLIER.minSessions) return [];
  const med = median(ctx.sessions.map((s) => s.cost));
  const candidates = ctx.sessions.filter((s) => !explained.has(s.id));
  if (candidates.length === 0 || med <= 0) return [];
  const top = candidates.reduce((a, b) => (b.cost > a.cost ? b : a));
  if (top.cost < floorUsd(ctx, "outlier_task", OUTLIER.minSessionCostUsd) || top.cost < OUTLIER.minMultipleOfMedian * med) return [];
  return [
    {
      ruleId: "outlier_task",
      severity: "low",
      subjectType: "session",
      subjectId: top.id,
      params: {
        project: top.project,
        developerId: top.developerId,
        sessionCostUsd: round2(top.cost),
        multiple: Math.round((top.cost / med) * 10) / 10,
        medianUsd: round2(med),
      },
      estWeeklySavingsUsd: null, // no root cause → no honest savings estimate
      fixKind: "recommend",
      dedupeKey: `outlier_task:${top.id}`,
    },
  ];
}
