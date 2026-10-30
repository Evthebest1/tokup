import { costOf, findEntry, normalizeModelId } from "@/lib/catalog";
import { LEARNED, LOOKBACK_DAYS } from "./thresholds";
import { floorUsd, isoWeek, round2, type Finding, type RuleContext, type Sess } from "./types";

const bucket = (n: number, bounds: number[]) => bounds.filter((b) => n >= b).length;
const shapeOf = (s: Sess) =>
  `${bucket(s.reqs.length, LEARNED.requestBuckets)}:${bucket(s.reqs.reduce((n, r) => n + r.output, 0), LEARNED.outputBuckets)}`;
const successRate = (ss: Sess[]) => {
  const calls = ss.reduce((n, s) => n + (s.toolCalls ?? 0), 0);
  return calls < LEARNED.minToolCalls ? null : 1 - ss.reduce((n, s) => n + (s.toolFails ?? 0), 0) / calls;
};

// Learned from the account's own history rather than a fixed threshold: in a
// project, top-tier sessions whose shape (request count × output size) the
// account already runs on a cheaper model, with a tool success rate no worse,
// are candidates for that cheaper model. Savings = recent top-tier sessions
// re-priced at it. Recommend-only: settings can't route by session shape.
// `skipProjects` = projects oversized_model already flagged this week.
export function learnedRouting(ctx: RuleContext, skipProjects: Set<string>): Finding[] {
  const recentFrom = ctx.now.getTime() - LOOKBACK_DAYS * 86_400_000;
  type Group = { top: Sess[]; cheap: Map<string, Sess[]> };
  const groups = new Map<string, Group>();
  for (const s of ctx.history ?? []) {
    // Claude Code only for now (Codex addendum §4): the fix is Claude Code's /model.
    if ((s.tool ?? "claude_code") !== "claude_code") continue;
    if (!s.primaryModel || s.reqs.length === 0) continue;
    const e = findEntry(ctx.catalog, s.primaryModel, new Date(s.reqs[0].ts));
    if (!e) continue;
    const key = `${s.project ?? ""}|${shapeOf(s)}`;
    const g: Group = groups.get(key) ?? { top: [], cheap: new Map() };
    if (e.tier === "top") g.top.push(s);
    else g.cheap.set(e.model_id, [...(g.cheap.get(e.model_id) ?? []), s]);
    groups.set(key, g);
  }

  const byProject = new Map<string, { sessions: number; actual: number; repriced: number; proof: number; model: string; proofModel: string }>();
  for (const [key, g] of groups) {
    const project = key.split("|")[0];
    if (skipProjects.has(project || "untagged")) continue;
    const [proofModel, proof] = [...g.cheap].sort((a, b) => b[1].length - a[1].length)[0] ?? [];
    if (!proofModel || proof.length < LEARNED.minProofSessions) continue;
    const topRate = successRate(g.top);
    const cheapRate = successRate(proof);
    if (topRate == null || cheapRate == null || cheapRate < topRate - LEARNED.maxSuccessDrop) continue;

    const recent = g.top.filter((s) => s.reqs[s.reqs.length - 1].ts >= recentFrom);
    if (recent.length === 0) continue;
    const p = byProject.get(project) ?? { sessions: 0, actual: 0, repriced: 0, proof: 0, model: normalizeModelId(recent[0].primaryModel!), proofModel };
    if (p.proofModel !== proofModel) continue; // one suggestion per project: the first learned model wins
    p.proof += proof.length;
    for (const s of recent) {
      const target = findEntry(ctx.catalog, proofModel, new Date(s.reqs[0].ts));
      if (!target) continue;
      p.sessions += 1;
      p.actual += s.cost;
      p.repriced += s.reqs.reduce((sum, r) => sum + costOf(r, target), 0);
    }
    byProject.set(project, p);
  }

  const out: Finding[] = [];
  for (const [project, p] of byProject) {
    const savings = p.actual - p.repriced;
    if (p.sessions < LEARNED.minSessions || savings < floorUsd(ctx, "learned_routing", LEARNED.minWeeklySavingsUsd)) continue;
    out.push({
      ruleId: "learned_routing",
      severity: "medium",
      subjectType: "workspace",
      subjectId: project || "untagged",
      params: { project: project || null, sessions: p.sessions, model: p.model, suggestedModel: p.proofModel, proofSessions: p.proof },
      estWeeklySavingsUsd: round2(savings),
      fixKind: "recommend",
      dedupeKey: `learned_routing:${project || "untagged"}:${isoWeek(ctx.now)}`,
    });
  }
  return out;
}
