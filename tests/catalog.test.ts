import { describe, expect, test } from "vitest";
import { costOf, findEntry, normalizeModelId, priceRequest, type CatalogEntry } from "@/lib/catalog";

const base = {
  provider: "anthropic",
  long_context_output_multiplier: null,
  tier: "top",
  price_cache_write_1h: 0,
  context_window: 1_000_000,
  long_context_threshold: null,
  long_context_multiplier: null,
  fast_multiplier: null,
  status: "confirmed",
} as const;

const opus55: CatalogEntry = {
  ...base,
  model_id: "claude-opus-5-5",
  effective_from: "2026-01-01",
  display_name: "Claude Opus 5.5",
  price_input: 4,
  price_output: 20,
  price_cache_read: 0.2,
  price_cache_write_5m: 5,
  fast_multiplier: 2,
};
const haiku55: CatalogEntry = {
  ...base,
  model_id: "claude-haiku-5-5",
  effective_from: "2026-01-01",
  display_name: "Claude Haiku 5.5",
  tier: "small",
  price_input: 0.1,
  price_output: 0.5,
  price_cache_read: 0.01,
  price_cache_write_5m: 0.125,
  long_context_threshold: 100_000,
  long_context_multiplier: 5,
};

// gpt-6-luna as published 2026-10-30 (developers.openai.com/api/docs/pricing).
const luna: CatalogEntry = {
  ...base,
  provider: "openai",
  model_id: "gpt-6-luna",
  effective_from: "2026-10-30",
  display_name: "GPT-6 Luna",
  tier: "small",
  price_input: 0.1,
  price_output: 0.5,
  price_cache_read: 0.01,
  price_cache_write_5m: 0.125,
  price_cache_write_1h: 0.25,
  long_context_threshold: 272_000,
  long_context_multiplier: 2,
  long_context_output_multiplier: 1.5,
};

describe("OpenAI pricing", () => {
  test("a real Codex response (uncached input already split out) prices at the short-context rates", () => {
    // Captured: input 15,231 incl. 12,160 cached, output 45.
    const t = { input: 15_231 - 12_160, output: 45, cacheRead: 12_160, cacheCreation: 0 };
    expect(priceRequest(t, luna, null, null)).toBeCloseTo((3_071 * 0.1 + 45 * 0.5 + 12_160 * 0.01) / 1e6, 12);
  });
  test("long context doubles input and cache but raises output only 1.5×", () => {
    const t = { input: 300_000, output: 1_000, cacheRead: 0, cacheCreation: 0 };
    expect(costOf(t, luna)).toBeCloseTo((300_000 * 0.1 * 2 + 1_000 * 0.5 * 1.5) / 1e6, 12);
  });
  test("cache writes use the 30-minute rate", () => {
    const t = { input: 0, output: 0, cacheRead: 0, cacheCreation: 100_000 }; // under the 272K long-context threshold
    expect(priceRequest(t, luna, null, null)).toBeCloseTo(0.0125, 12);
  });
});

describe("costOf", () => {
  test("sums all four token types at catalog rates", () => {
    // 10K in × $4 + 2K out × $20 + 50K read × $0.20 + 20K write × $5 (5m), per MTok
    // = 0.04 + 0.04 + 0.01 + 0.10 = $0.19
    expect(costOf({ input: 10_000, output: 2_000, cacheRead: 50_000, cacheCreation: 20_000 }, opus55, null, "5m")).toBeCloseTo(0.19, 10);
  });

  test("fast mode doubles Opus 5.5", () => {
    expect(costOf({ input: 1_000_000, output: 0, cacheRead: 0, cacheCreation: 0 }, opus55, "fast")).toBeCloseTo(8, 10);
  });

  test("Haiku 5.5 prompt over 100K (cache reads count) pays 5×", () => {
    const under = { input: 50_000, output: 1_000, cacheRead: 50_000, cacheCreation: 0 }; // exactly 100K: not over
    const over = { ...under, cacheRead: 50_001 };
    expect(costOf(under, haiku55)).toBeCloseTo((50_000 * 0.1 + 1_000 * 0.5 + 50_000 * 0.01) / 1e6, 12);
    expect(costOf(over, haiku55)).toBeCloseTo((5 * (50_000 * 0.1 + 1_000 * 0.5 + 50_001 * 0.01)) / 1e6, 12);
  });
});

describe("priceRequest (real Claude Code captures, Oct 2026)", () => {
  const haiku45: CatalogEntry = {
    ...base,
    model_id: "claude-haiku-4-5",
    effective_from: "2026-01-01",
    display_name: "Claude Haiku 4.5",
    tier: "small",
    price_input: 1,
    price_output: 5,
    price_cache_read: 0.1,
    price_cache_write_5m: 1.25,
    price_cache_write_1h: 2,
  };

  test("reproduces Claude Code's reported cost via the 1h cache-write rate", () => {
    const t = { input: 10, output: 496, cacheRead: 25_140, cacheCreation: 27_214 };
    expect(priceRequest(t, haiku45, "normal", 0.059432)).toBeCloseTo(0.059432, 9);
    expect(priceRequest({ input: 8, output: 52, cacheRead: 52_354, cacheCreation: 4_046 }, haiku45, "normal", 0.0135954)).toBeCloseTo(0.0135954, 9);
  });

  test("selects the 5m rate when that's what the vendor cost reflects", () => {
    const t = { input: 10, output: 496, cacheRead: 25_140, cacheCreation: 27_214 };
    expect(priceRequest(t, haiku45, "normal", 0.0390215)).toBeCloseTo(0.0390215, 9);
  });
});

describe("findEntry", () => {
  const repriced: CatalogEntry = { ...opus55, effective_from: "2026-11-01", price_input: 3 };
  const pending: CatalogEntry = { ...opus55, effective_from: "2026-10-01", price_input: 99, status: "pending" };
  const entries = [opus55, repriced, pending];

  test("picks the row in effect at the event time, ignoring pending rows", () => {
    expect(findEntry(entries, "claude-opus-5-5", new Date("2026-10-15T12:00:00Z"))?.price_input).toBe(4);
    expect(findEntry(entries, "claude-opus-5-5", new Date("2026-11-02T00:00:00Z"))?.price_input).toBe(3);
  });

  test("unknown or pre-catalog models are unpriced, never guessed", () => {
    expect(findEntry(entries, "claude-unknown-9", new Date())).toBeNull();
    expect(findEntry(entries, "claude-opus-5-5", new Date("2025-12-31T00:00:00Z"))).toBeNull();
  });
});

test("normalizeModelId strips snapshots, variants and platform prefixes", () => {
  expect(normalizeModelId("claude-sonnet-4-5-20250929")).toBe("claude-sonnet-4-5");
  expect(normalizeModelId("claude-opus-4-6[1m]")).toBe("claude-opus-4-6");
  expect(normalizeModelId("us.anthropic.claude-haiku-4-5-20251001-v1:0")).toBe("claude-haiku-4-5");
  expect(normalizeModelId("claude-opus-4-5@20251101")).toBe("claude-opus-4-5");
  expect(normalizeModelId("claude-opus-5-5")).toBe("claude-opus-5-5");
});
