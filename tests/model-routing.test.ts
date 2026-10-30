import { describe, expect, test } from "vitest";
import { routeModelPayload } from "@/lib/apply";
import type { CatalogEntry } from "@/lib/catalog";
import { runRules } from "@/lib/rules";
import { modelRouting, reopenOnUpgrade } from "@/lib/rules/model-routing";
import { tuningFrom } from "@/lib/rules/tuning";
import type { Req, RuleContext, Sess } from "@/lib/rules/types";

const entry = (model_id: string, tier: CatalogEntry["tier"], inp: number, out: number, provider = "anthropic") =>
  ({
    model_id, tier, provider, display_name: model_id, effective_from: "2026-01-01", status: "confirmed",
    price_input: inp, price_output: out, price_cache_read: inp / 10, price_cache_write_5m: inp * 1.25, price_cache_write_1h: inp * 2,
    context_window: 1_000_000, long_context_threshold: null, long_context_multiplier: null, long_context_output_multiplier: null, fast_multiplier: null,
  }) as CatalogEntry;
const catalog = [
  entry("claude-opus-5-5", "top", 4, 20),
  entry("claude-sonnet-5-5", "mid", 2, 10),
  entry("gpt-6-astra", "top", 10, 50, "openai"),
  entry("gpt-6.1-sol", "mid", 2, 10, "openai"),
];

const NOW = new Date("2026-10-26T12:00:00Z");
const D = 86_400_000;
const OPUS = "claude-opus-5-5";
const SONNET = "claude-sonnet-5-5";

// Short, low-output session: the general heuristic's shape.
const short = (id: string, model: string, p: Partial<Sess> = {}): Sess => {
  const reqs: Req[] = [{ ts: NOW.getTime() - 2 * D, model, input: 200_000, output: 800, cacheRead: 0, cacheCreation: 0, cost: model === OPUS ? 0.816 : 2.04 }];
  return { id, developerId: "dev-a", project: "payments", primaryModel: model, reqs, cost: reqs[0].cost, ...p };
};
// 30-request sessions: too long for the general heuristic, so only proof can flag them.
const mid = (id: string, model: string, daysAgo: number, p: Partial<Sess> = {}): Sess => {
  const reqs = Array.from({ length: 30 }, (_, i) => ({
    ts: NOW.getTime() - daysAgo * D + i * 60_000, model, input: 20_000, output: 1_000, cacheRead: 0, cacheCreation: 0, cost: model === OPUS ? 0.1 : 0.05,
  }));
  return { id, developerId: "dev-a", project: "payments", primaryModel: model, reqs, cost: reqs.reduce((s, x) => s + x.cost, 0), toolCalls: 10, toolFails: 1, ...p };
};
const proofHistory = (opusDaysAgo = [1, 2, 3], opusFails = 1) => [
  ...Array.from({ length: 6 }, (_, i) => mid(`son-${i}`, SONNET, 16 + i)),
  ...opusDaysAgo.map((d, i) => mid(`opus-${i}`, OPUS, d, { toolFails: opusFails })),
];
const ctx = (sessions: Sess[], history: Sess[] = [], tuning: RuleContext["tuning"] = {}): RuleContext =>
  ({ now: NOW, sessions, daily: [], catalog, history, tuning });

describe("model_routing — general guidance", () => {
  const shorts = ["a", "b", "c"].map((id) => short(id, OPUS));
  test("fires for a single-model Claude Code user, priced at the curated target", () => {
    const [f] = modelRouting(ctx(shorts));
    expect(f).toMatchObject({
      ruleId: "model_routing", fixKind: "apply", subjectId: "payments",
      params: { tool: "claude_code", confidence: "general", sessions: 3, suggestedModel: SONNET, proofSessions: null },
      dedupeKey: "model_routing:claude_code:payments:2026-W44",
    });
    // per session: Opus 200K×4 + 800×20 = $0.816; Sonnet 200K×2 + 800×10 = $0.408
    expect(f.estWeeklySavingsUsd).toBeCloseTo(3 * 0.408, 2);
  });
  test("fires for Codex on its own top tier, targeting an OpenAI model", () => {
    const codex = ["a", "b", "c"].map((id) => short(id, "gpt-6-astra", { tool: "codex", project: null }));
    const [f] = modelRouting(ctx(codex));
    expect(f).toMatchObject({ params: { tool: "codex", confidence: "general", suggestedModel: "gpt-6.1-sol" }, dedupeKey: "model_routing:codex:untagged:2026-W44" });
  });
  test("quiet for mid-tier models, long sessions, or one-offs", () => {
    expect(modelRouting(ctx(["a", "b", "c"].map((id) => short(id, SONNET))))).toEqual([]);
    expect(modelRouting(ctx(["a", "b", "c"].map((id) => mid(id, OPUS, 1))))).toEqual([]);
    expect(modelRouting(ctx(shorts.slice(0, 2)))).toEqual([]);
  });
});

describe("model_routing — proven on the account's own data", () => {
  test("upgrades to proven with the same dedupe key when proof exists", () => {
    const general = modelRouting(ctx(["a", "b", "c"].map((id) => short(id, OPUS))))[0];
    const [f] = modelRouting(ctx(["a", "b", "c"].map((id) => short(id, OPUS)), proofHistory()));
    expect(f).toMatchObject({ params: { confidence: "proven", proofSessions: 6, model: OPUS, suggestedModel: SONNET } });
    expect(f.dedupeKey).toBe(general.dedupeKey);
  });
  test("weekly savings normalize the 14-day window", () => {
    const [f] = modelRouting(ctx([], proofHistory()));
    // 3 sessions × 30 × (20K × $2 + 1K × $10)/MTok saved over 14 days → per week
    expect(f.estWeeklySavingsUsd).toBeCloseTo((3 * 30 * 0.05 * 7) / 14, 2);
  });
  test("counts top-tier sessions up to 14 days old (was 7)", () => {
    expect(modelRouting(ctx([], proofHistory([9, 10, 11])))[0]?.params.confidence).toBe("proven");
    expect(modelRouting(ctx([], proofHistory([15, 16, 17])))).toEqual([]);
  });
  test("no proof when the cheaper model's tool success is clearly worse, or proof is thin", () => {
    expect(modelRouting(ctx([], proofHistory([1, 2, 3], 0)))).toEqual([]); // opus 100% vs sonnet 90%
    expect(modelRouting(ctx([], proofHistory().slice(2)))).toEqual([]);
  });
  test("never mixes tools: Claude proof doesn't count for Codex", () => {
    const codexTop = ["x", "y", "z"].map((id) => mid(id, "gpt-6-astra", 1, { tool: "codex" }));
    const claudeProof = proofHistory().filter((s) => s.primaryModel === SONNET);
    expect(modelRouting(ctx([], [...codexTop, ...claudeProof]))).toEqual([]);
  });
  test("a raised floor silences it", () => {
    expect(modelRouting(ctx([], proofHistory(), { model_routing: 5 }))).toEqual([]);
  });
  test("runs as part of runRules", () => {
    expect(runRules(ctx([], proofHistory())).map((f) => f.ruleId)).toContain("model_routing");
  });
});

describe("reopenOnUpgrade", () => {
  const proven = modelRouting(ctx(["a", "b", "c"].map((id) => short(id, OPUS)), proofHistory()));
  const key = proven[0].dedupeKey;
  test("reopens a finding dismissed as general guidance once it's proven", () => {
    expect(reopenOnUpgrade([{ dedupe_key: key, status: "dismissed", params: { confidence: "general" } }], proven)).toEqual([key]);
  });
  test("a dismissed proven finding stays dismissed; open or applied ones aren't touched", () => {
    expect(reopenOnUpgrade([{ dedupe_key: key, status: "dismissed", params: { confidence: "proven" } }], proven)).toEqual([]);
    expect(reopenOnUpgrade([{ dedupe_key: key, status: "applied", params: { confidence: "general" } }], proven)).toEqual([]);
  });
});

describe("apply payload", () => {
  test("Codex routes via a top-level model line in ~/.codex/config.toml", () => {
    expect(routeModelPayload({ tool: "codex", project: null, model: "gpt-6-astra", suggestedModel: "gpt-6.1-sol" })).toMatchObject({
      tool: "codex", project: null, file: "~/.codex/config.toml", snippet: 'model = "gpt-6.1-sol"',
    });
  });
  test("Claude Code is unchanged", () => {
    expect(routeModelPayload({ tool: "claude_code", project: "payments", model: OPUS, suggestedModel: SONNET }).snippet).toBe(
      JSON.stringify({ model: SONNET }, null, 2),
    );
  });
});

describe("tuningFrom", () => {
  const rows = (rule: string, status: string, n: number) => Array.from({ length: n }, () => ({ rule_id: rule, status }));
  test("raises a rule's floor after repeated dismissals, never when a fix was applied", () => {
    expect(tuningFrom(rows("cache_spike", "dismissed", 2))).toEqual({});
    expect(tuningFrom(rows("cache_spike", "dismissed", 3))).toEqual({ cache_spike: 2 });
    expect(tuningFrom(rows("cache_spike", "dismissed", 7))).toEqual({ cache_spike: 4 });
    expect(tuningFrom([...rows("cache_spike", "dismissed", 7), ...rows("cache_spike", "applied", 1)])).toEqual({});
  });
});
