import { costOf, findEntry, normalizeModelId } from "@/lib/catalog";
import { OVERSIZED } from "./thresholds";
import { floorUsd, isoWeek, round2, type Finding, type RuleContext } from "./types";

// Short, low-output sessions on a top-tier model that recur in a project:
// candidates for routing to a cheaper model. Savings = the same tokens
// re-priced at the suggested model.
export function oversizedModel(ctx: RuleContext): Finding[] {
  const groups = new Map<string, { sessions: number; actual: number; repriced: number; model: string }>();
  for (const s of ctx.sessions) {
    // Claude Code only: the suggestion and the apply snippet are Claude settings.
    if ((s.tool ?? "claude_code") !== "claude_code") continue;
    if (!s.primaryModel || s.reqs.length >= OVERSIZED.maxRequests) continue;
    const at = new Date(s.reqs[0]?.ts ?? ctx.now.getTime());
    const current = findEntry(ctx.catalog, s.primaryModel, at);
    const target = findEntry(ctx.catalog, OVERSIZED.suggestedModel, at);
    if (!current || !target || current.tier !== "top") continue;
    if (s.reqs.reduce((n, r) => n + r.output, 0) >= OVERSIZED.maxOutputTokens) continue;

    const repriced = s.reqs.reduce(
      (sum, r) => sum + costOf({ input: r.input, output: r.output, cacheRead: r.cacheRead, cacheCreation: r.cacheCreation }, target),
      0,
    );
    const key = s.project ?? "";
    const g = groups.get(key) ?? { sessions: 0, actual: 0, repriced: 0, model: normalizeModelId(s.primaryModel) };
    g.sessions += 1;
    g.actual += s.cost;
    g.repriced += repriced;
    groups.set(key, g);
  }

  const out: Finding[] = [];
  for (const [project, g] of groups) {
    const savings = g.actual - g.repriced;
    if (g.sessions < OVERSIZED.minSessions || savings < floorUsd(ctx, "oversized_model", OVERSIZED.minWeeklySavingsUsd)) continue;
    out.push({
      ruleId: "oversized_model",
      severity: "medium",
      subjectType: "workspace",
      subjectId: project || "untagged",
      params: { project: project || null, sessions: g.sessions, model: g.model, suggestedModel: OVERSIZED.suggestedModel },
      estWeeklySavingsUsd: round2(savings),
      fixKind: "apply", // model routing is mechanical — see Apply fix
      dedupeKey: `oversized_model:${project || "untagged"}:${isoWeek(ctx.now)}`,
    });
  }
  return out;
}
