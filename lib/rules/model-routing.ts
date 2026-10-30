import { costOf, findEntry, normalizeModelId } from "@/lib/catalog";
import { LEARNED, OVERSIZED, ROUTING_TARGET } from "./thresholds";
import { floorUsd, isoWeek, round2, type Finding, type RuleContext, type Sess } from "./types";

// Model routing: one finding per tool + project, in exactly two states.
//  - proven:  the account's own history shows a cheaper model already handles
//             sessions of the same shape (request count × output size) with a
//             tool success rate no worse. Learned per account, per tool.
//  - general: Tokup's curated heuristic (short, low-output, recurring sessions
//             on a top-tier model), priced at a per-tool default target.
// Proven wins when both qualify; the dedupe key is shared, so a finding
// upgrades in place. Tools are never compared with each other.

type Tool = NonNullable<Sess["tool"]>;
const TOOLS: Tool[] = ["claude_code", "codex"];
const toolOf = (s: Sess): Tool => s.tool ?? "claude_code";

type Candidate = { sessions: number; actual: number; repriced: number; model: string; target: string; proof?: number };

const bucket = (n: number, bounds: number[]) => bounds.filter((b) => n >= b).length;
const shapeOf = (s: Sess) =>
  `${bucket(s.reqs.length, LEARNED.requestBuckets)}:${bucket(s.reqs.reduce((n, r) => n + r.output, 0), LEARNED.outputBuckets)}`;
const successRate = (ss: Sess[]) => {
  const calls = ss.reduce((n, s) => n + (s.toolCalls ?? 0), 0);
  return calls < LEARNED.minToolCalls ? null : 1 - ss.reduce((n, s) => n + (s.toolFails ?? 0), 0) / calls;
};
const reprice = (s: Sess, target: string, ctx: RuleContext) => {
  const e = findEntry(ctx.catalog, target, new Date(s.reqs[0].ts));
  return e ? s.reqs.reduce((sum, r) => sum + costOf(r, e), 0) : null;
};

// General: today's short-task heuristic over the last LOOKBACK_DAYS.
function general(ctx: RuleContext, tool: Tool): Map<string, Candidate> {
  const out = new Map<string, Candidate>();
  const target = ROUTING_TARGET[tool];
  for (const s of ctx.sessions) {
    if (toolOf(s) !== tool || !s.primaryModel || s.reqs.length === 0 || s.reqs.length >= OVERSIZED.maxRequests) continue;
    if (findEntry(ctx.catalog, s.primaryModel, new Date(s.reqs[0].ts))?.tier !== "top") continue;
    if (s.reqs.reduce((n, r) => n + r.output, 0) >= OVERSIZED.maxOutputTokens) continue;
    const repriced = reprice(s, target, ctx);
    if (repriced == null) continue;
    const key = s.project ?? "";
    const c = out.get(key) ?? { sessions: 0, actual: 0, repriced: 0, model: normalizeModelId(s.primaryModel), target };
    c.sessions += 1;
    c.actual += s.cost;
    c.repriced += repriced;
    out.set(key, c);
  }
  return out;
}

// Proven: learned from LEARNED.lookbackDays of the account's own history;
// top-tier sessions count when they ran in the last LEARNED.recentDays.
function proven(ctx: RuleContext, tool: Tool): Map<string, Candidate> {
  const recentFrom = ctx.now.getTime() - LEARNED.recentDays * 86_400_000;
  type Group = { top: Sess[]; cheap: Map<string, Sess[]> };
  const groups = new Map<string, Group>();
  for (const s of ctx.history ?? []) {
    if (toolOf(s) !== tool || !s.primaryModel || s.reqs.length === 0) continue;
    const e = findEntry(ctx.catalog, s.primaryModel, new Date(s.reqs[0].ts));
    if (!e) continue;
    const key = `${s.project ?? ""}|${shapeOf(s)}`;
    const g: Group = groups.get(key) ?? { top: [], cheap: new Map() };
    if (e.tier === "top") g.top.push(s);
    else g.cheap.set(e.model_id, [...(g.cheap.get(e.model_id) ?? []), s]);
    groups.set(key, g);
  }

  const out = new Map<string, Candidate>();
  for (const [key, g] of groups) {
    const project = key.split("|")[0];
    const [target, proof] = [...g.cheap].sort((a, b) => b[1].length - a[1].length)[0] ?? [];
    if (!target || proof.length < LEARNED.minProofSessions) continue;
    const topRate = successRate(g.top);
    const cheapRate = successRate(proof);
    if (topRate == null || cheapRate == null || cheapRate < topRate - LEARNED.maxSuccessDrop) continue;

    const recent = g.top.filter((s) => s.reqs[s.reqs.length - 1].ts >= recentFrom);
    if (recent.length === 0) continue;
    const c = out.get(project) ?? { sessions: 0, actual: 0, repriced: 0, proof: 0, model: normalizeModelId(recent[0].primaryModel!), target };
    if (c.target !== target) continue; // one suggestion per project: the first learned model wins
    c.proof = (c.proof ?? 0) + proof.length;
    for (const s of recent) {
      const repriced = reprice(s, target, ctx);
      if (repriced == null) continue;
      c.sessions += 1;
      c.actual += s.cost;
      c.repriced += repriced;
    }
    out.set(project, c);
  }
  return out;
}

export function modelRouting(ctx: RuleContext): Finding[] {
  const out: Finding[] = [];
  const floor = floorUsd(ctx, "model_routing", OVERSIZED.minWeeklySavingsUsd);
  for (const tool of TOOLS) {
    const p = proven(ctx, tool);
    const g = general(ctx, tool);
    for (const project of new Set([...p.keys(), ...g.keys()])) {
      const pc = p.get(project);
      // Proven savings span LEARNED.recentDays; normalize to a week.
      const pWeekly = pc ? ((pc.actual - pc.repriced) * 7) / LEARNED.recentDays : 0;
      const gc = g.get(project);
      const gWeekly = gc ? gc.actual - gc.repriced : 0;
      const pick =
        pc && pc.sessions >= LEARNED.minSessions && pWeekly >= floor
          ? { c: pc, weekly: pWeekly, confidence: "proven" as const }
          : gc && gc.sessions >= OVERSIZED.minSessions && gWeekly >= floor
            ? { c: gc, weekly: gWeekly, confidence: "general" as const }
            : null;
      if (!pick) continue;
      out.push({
        ruleId: "model_routing",
        severity: "medium",
        subjectType: "workspace",
        subjectId: project || "untagged",
        params: {
          tool,
          confidence: pick.confidence,
          project: project || null,
          sessions: pick.c.sessions,
          model: pick.c.model,
          suggestedModel: pick.c.target,
          proofSessions: pick.c.proof ?? null,
        },
        estWeeklySavingsUsd: round2(pick.weekly),
        fixKind: "apply", // snippet + verify, a human applies (both states, by decision)
        dedupeKey: `model_routing:${tool}:${project || "untagged"}:${isoWeek(ctx.now)}`,
      });
    }
  }
  return out;
}

// A finding dismissed as general guidance reopens once when the account's own
// data proves it (new evidence). Dismissing the proven version is final.
export function reopenOnUpgrade(
  existing: { dedupe_key: string; status: string; params: Record<string, unknown> }[],
  incoming: Finding[],
): string[] {
  const provenKeys = new Set(incoming.filter((f) => f.ruleId === "model_routing" && f.params.confidence === "proven").map((f) => f.dedupeKey));
  return existing
    .filter((e) => provenKeys.has(e.dedupe_key) && e.status === "dismissed" && e.params.confidence === "general")
    .map((e) => e.dedupe_key);
}
