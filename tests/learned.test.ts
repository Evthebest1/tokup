import { describe, expect, test } from "vitest";
import type { CatalogEntry } from "@/lib/catalog";
import { runRules } from "@/lib/rules";
import { learnedRouting } from "@/lib/rules/learned-routing";
import { tuningFrom } from "@/lib/rules/tuning";
import type { Req, RuleContext, Sess } from "@/lib/rules/types";

const entry = (model_id: string, tier: CatalogEntry["tier"], inp: number, out: number) =>
  ({
    model_id, tier, display_name: model_id, effective_from: "2026-01-01", status: "confirmed",
    price_input: inp, price_output: out, price_cache_read: inp / 10, price_cache_write_5m: inp * 1.25, price_cache_write_1h: inp * 2,
    context_window: 1_000_000, long_context_threshold: null, long_context_multiplier: null, fast_multiplier: null,
  }) as CatalogEntry;
const catalog = [entry("claude-opus-5-5", "top", 4, 20), entry("claude-sonnet-5-5", "mid", 2, 10)];

const NOW = new Date("2026-10-26T12:00:00Z");
const D = 86_400_000;
const OPUS = "claude-opus-5-5";
const SONNET = "claude-sonnet-5-5";
// 30 requests × 20K input + 1K output: mid-sized sessions oversized_model doesn't look at.
const reqs = (ts: number, model: string): Req[] =>
  Array.from({ length: 30 }, (_, i) => ({ ts: ts + i * 60_000, model, input: 20_000, output: 1_000, cacheRead: 0, cacheCreation: 0, cost: model === OPUS ? 0.1 : 0.05 }));
const sess = (id: string, model: string, daysAgo: number, p: Partial<Sess> = {}): Sess => {
  const r = reqs(NOW.getTime() - daysAgo * D, model);
  return { id, developerId: "dev-a", project: "payments", primaryModel: model, reqs: r, cost: r.reduce((s, x) => s + x.cost, 0), toolCalls: 10, toolFails: 1, ...p };
};
const history = (opusFails = 1) => [
  ...Array.from({ length: 6 }, (_, i) => sess(`s-son-${i}`, SONNET, 10 + i)),
  ...Array.from({ length: 3 }, (_, i) => sess(`s-opus-${i}`, OPUS, 1 + i, { toolFails: opusFails })),
];
const ctx = (h: Sess[], tuning: RuleContext["tuning"] = {}): RuleContext => ({ now: NOW, sessions: [], daily: [], catalog, history: h, tuning });

describe("learned_routing", () => {
  test("recommends the cheaper model the account already runs for the same shape", () => {
    const [f] = learnedRouting(ctx(history()), new Set());
    expect(f).toMatchObject({
      ruleId: "learned_routing", fixKind: "recommend", subjectId: "payments",
      params: { sessions: 3, proofSessions: 6, model: OPUS, suggestedModel: SONNET },
    });
    // 3 sessions × 30 × (20K × $2 + 1K × $10)/MTok saved
    expect(f.estWeeklySavingsUsd).toBeCloseTo(3 * 30 * 0.05, 2);
  });
  test("quiet when the cheaper model's tool success rate is clearly worse", () => {
    expect(learnedRouting(ctx(history(0)), new Set())).toEqual([]); // opus 100% vs sonnet 90%
  });
  test("quiet without enough proof, or when oversized_model already covers the project", () => {
    expect(learnedRouting(ctx(history().slice(2)), new Set())).toEqual([]);
    expect(learnedRouting(ctx(history()), new Set(["payments"]))).toEqual([]);
  });
  test("ignores Codex sessions", () => {
    expect(learnedRouting(ctx(history().map((s) => ({ ...s, tool: "codex" as const }))), new Set())).toEqual([]);
  });
  test("a raised floor silences it", () => {
    expect(learnedRouting(ctx(history(), { learned_routing: 5 }), new Set())).toEqual([]);
  });
  test("runs as part of runRules", () => {
    expect(runRules(ctx(history())).map((f) => f.ruleId)).toContain("learned_routing");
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
