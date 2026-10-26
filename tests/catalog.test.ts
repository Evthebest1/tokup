import { describe, expect, test } from "vitest";
import { costOf, findEntry, normalizeModelId, type CatalogEntry } from "@/lib/catalog";

const base = {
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

describe("costOf", () => {
  test("sums all four token types at catalog rates", () => {
    // 10K in × $4 + 2K out × $20 + 50K read × $0.20 + 20K write × $5, per MTok
    // = 0.04 + 0.04 + 0.01 + 0.10 = $0.19
    expect(costOf({ input: 10_000, output: 2_000, cacheRead: 50_000, cacheCreation: 20_000 }, opus55)).toBeCloseTo(0.19, 10);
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
