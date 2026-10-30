import { describe, expect, test } from "vitest";
import type { CatalogEntry } from "@/lib/catalog";
import { runRules } from "@/lib/rules";
import { cacheSpike } from "@/lib/rules/cache-spike";
import { contextResend } from "@/lib/rules/context-resend";
import { outlierTask } from "@/lib/rules/outlier";
import { oversizedModel } from "@/lib/rules/oversized-model";
import { staleSession } from "@/lib/rules/stale-session";
import type { Req, RuleContext, Sess } from "@/lib/rules/types";

const entry = (model_id: string, tier: CatalogEntry["tier"], inp: number, out: number, read: number, w5: number, w1h: number) =>
  ({
    model_id, tier, display_name: model_id, effective_from: "2026-01-01", status: "confirmed",
    price_input: inp, price_output: out, price_cache_read: read, price_cache_write_5m: w5, price_cache_write_1h: w1h,
    context_window: 1_000_000, long_context_threshold: null, long_context_multiplier: null, fast_multiplier: null,
  }) as CatalogEntry;
const catalog = [entry("claude-opus-5-5", "top", 4, 20, 0.2, 5, 8), entry("claude-sonnet-5-5", "mid", 2, 10, 0.1, 2.5, 4)];

const NOW = new Date("2026-10-26T12:00:00Z");
const H = 3_600_000;
const req = (ts: number, p: Partial<Req> = {}): Req => ({ ts, model: "claude-opus-5-5", input: 1000, output: 500, cacheRead: 0, cacheCreation: 0, cost: 0.05, ...p });
const sess = (id: string, reqs: Req[], p: Partial<Sess> = {}): Sess => ({
  id, developerId: "dev-a", project: "payments", primaryModel: "claude-opus-5-5", reqs, cost: reqs.reduce((s, r) => s + r.cost, 0), ...p,
});
const ctx = (sessions: Sess[], daily: RuleContext["daily"] = []): RuleContext => ({ now: NOW, sessions, daily, catalog });
const t0 = NOW.getTime() - 48 * H;

describe("stale_session", () => {
  const forgotten = sess("s-forgot", [req(t0, { cost: 1 }), req(t0 + 0.5 * H, { cost: 1 }), req(t0 + 5 * H, { cost: 3 })]);
  test("fires on a long session resumed after an idle gap that dominates the developer's spend", () => {
    const [f] = staleSession(ctx([forgotten, sess("s-small", [req(t0, { cost: 1 })])]));
    expect(f).toMatchObject({ ruleId: "stale_session", subjectId: "s-forgot", severity: "high", estWeeklySavingsUsd: 3 });
    expect(f.params.sharePct).toBe(83);
  });
  test("quiet without an idle gap, or when it's a small share", () => {
    const steady = sess("s-steady", Array.from({ length: 12 }, (_, i) => req(t0 + i * 0.45 * H, { cost: 0.5 })));
    expect(staleSession(ctx([steady]))).toEqual([]);
    const bigOther = sess("s-big", [req(t0, { cost: 50 })]);
    expect(staleSession(ctx([forgotten, bigOther]))).toEqual([]);
  });
});

describe("context_resend", () => {
  test("fires on repeated large uncached prompts, pricing repeats after the first", () => {
    const reqs = Array.from({ length: 4 }, (_, i) => req(t0 + i * 60_000, { input: 50_000, cacheRead: 1_000 }));
    const [f] = contextResend(ctx([sess("s-resend", reqs)]));
    // 3 repeats × 50K × ($4 − $0.20)/MTok = $0.57 → below the $1 floor
    expect(f).toBeUndefined();
    const big = Array.from({ length: 6 }, (_, i) => req(t0 + i * 60_000, { input: 120_000, cacheRead: 1_000 }));
    const [g] = contextResend(ctx([sess("s-resend", big)]));
    expect(g).toMatchObject({ ruleId: "context_resend", severity: "medium", params: { repeats: 6, tokensK: 120 } });
    expect(g.estWeeklySavingsUsd).toBeCloseTo(5 * 120_000 * 3.8 / 1e6, 2); // $2.28
  });
  test("quiet when the prompt is mostly served from cache", () => {
    const cached = Array.from({ length: 6 }, (_, i) => req(t0 + i * 60_000, { input: 30_000, cacheRead: 200_000 }));
    expect(contextResend(ctx([sess("s-cached", cached)]))).toEqual([]);
  });
});

describe("cache_spike", () => {
  const days = (n: number, cost: number) =>
    Array.from({ length: n }, (_, i) => ({ day: new Date(Date.parse("2026-10-24") - (n - i) * 86_400_000).toISOString().slice(0, 10), cost }));
  const spikeDay = Date.parse("2026-10-24T10:00:00Z");
  // $60 of cache: 30M cache reads × $0.20 = $6 + 6.75M writes × $8 = $54
  const spike = sess("s-spike", [req(spikeDay, { cacheRead: 30_000_000, cacheCreation: 6_750_000, cost: 64 })]);

  test("fires when a completed day jumps above the median and caching drives it", () => {
    const [f] = cacheSpike(ctx([spike], [...days(14, 4), { day: "2026-10-24", cost: 64 }]));
    expect(f).toMatchObject({ ruleId: "cache_spike", subjectId: "2026-10-24", severity: "high", estWeeklySavingsUsd: 60 });
    expect(f.params).toMatchObject({ multiple: 16, cacheSharePct: 94 });
  });
  test("quiet when the jump isn't cache-driven, or there's no baseline", () => {
    const plain = sess("s-plain", [req(spikeDay, { input: 1_000_000, cost: 64 })]);
    expect(cacheSpike(ctx([plain], [...days(14, 4), { day: "2026-10-24", cost: 64 }]))).toEqual([]);
    expect(cacheSpike(ctx([spike], [...days(3, 4), { day: "2026-10-24", cost: 64 }]))).toEqual([]);
  });
  test("ignores today's incomplete day", () => {
    const todaySpike = sess("s-today", [req(NOW.getTime() - H, { cacheRead: 30_000_000, cacheCreation: 6_750_000, cost: 64 })]);
    const daily = [...days(14, 4).map((d) => ({ ...d, day: new Date(Date.parse(d.day) + 2 * 86_400_000).toISOString().slice(0, 10) })), { day: "2026-10-26", cost: 64 }];
    expect(cacheSpike(ctx([todaySpike], daily))).toEqual([]);
  });
});

describe("oversized_model", () => {
  const simple = (id: string) => sess(id, [req(t0, { input: 200_000, output: 800, cost: 0.816 })]);
  test("ignores Codex sessions (the fix is a Claude Code setting)", () => {
    const codex = ["a", "b", "c"].map((id) => ({ ...simple(id), tool: "codex" as const }));
    expect(oversizedModel(ctx(codex))).toEqual([]);
  });
  test("fires per project when simple top-tier sessions recur, with repriced savings", () => {
    const [f] = oversizedModel(ctx([simple("a"), simple("b"), simple("c")]));
    expect(f).toMatchObject({ ruleId: "oversized_model", fixKind: "apply", subjectId: "payments", params: { sessions: 3, suggestedModel: "claude-sonnet-5-5" } });
    // per session: Opus 200K×4 + 800×20 = $0.816; Sonnet 200K×2 + 800×10 = $0.408
    expect(f.estWeeklySavingsUsd).toBeCloseTo(3 * 0.408, 2);
    expect(f.dedupeKey).toBe("oversized_model:payments:2026-W44");
  });
  test("quiet for complex sessions, mid-tier models, or one-offs", () => {
    const complex = (id: string) => sess(id, Array.from({ length: 12 }, (_, i) => req(t0 + i * 1000, { input: 200_000, cost: 0.8 })));
    expect(oversizedModel(ctx([complex("a"), complex("b"), complex("c")]))).toEqual([]);
    const onSonnet = (id: string) => ({ ...simple(id), primaryModel: "claude-sonnet-5-5" });
    expect(oversizedModel(ctx([onSonnet("a"), onSonnet("b"), onSonnet("c")]))).toEqual([]);
    expect(oversizedModel(ctx([simple("a"), simple("b")]))).toEqual([]);
  });
});

describe("outlier_task", () => {
  const typical = Array.from({ length: 5 }, (_, i) => sess(`t${i}`, [req(t0, { cost: 1 })]));
  test("surfaces the week's priciest session when it stands far out, without a savings guess", () => {
    const [f] = outlierTask(ctx([...typical, sess("whale", [req(t0, { cost: 9 })])]), new Set());
    expect(f).toMatchObject({ ruleId: "outlier_task", subjectId: "whale", severity: "low", estWeeklySavingsUsd: null, params: { multiple: 9 } });
  });
  test("skips sessions another rule explains and reports the next one that stands out", () => {
    const sessions = [...typical, sess("forgot", [req(t0, { cost: 20 })]), sess("whale", [req(t0, { cost: 9 })])];
    expect(outlierTask(ctx(sessions), new Set(["forgot"])).map((f) => f.subjectId)).toEqual(["whale"]);
  });
  test("quiet when already explained by another rule, or not far enough out", () => {
    expect(outlierTask(ctx([...typical, sess("whale", [req(t0, { cost: 9 })])]), new Set(["whale"]))).toEqual([]);
    expect(outlierTask(ctx([...typical, sess("meh", [req(t0, { cost: 2.5 })])]), new Set())).toEqual([]);
  });
});

test("runRules doesn't double-report a session as an outlier", () => {
  // Background sessions on Sonnet, so only the stale session can trip a rule.
  const typical = Array.from({ length: 5 }, (_, i) =>
    sess(`t${i}`, [req(t0, { model: "claude-sonnet-5-5", cost: 0.5 })], { developerId: `d${i}`, primaryModel: "claude-sonnet-5-5" }),
  );
  const forgotten = sess("s-forgot", [req(t0, { cost: 2 }), req(t0 + 0.5 * H, { cost: 2 }), req(t0 + 5 * H, { cost: 6 })]);
  const ids = runRules(ctx([...typical, forgotten])).map((f) => f.ruleId);
  expect(ids).toEqual(["stale_session"]);
});
