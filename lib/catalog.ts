// ModelCatalog lookup and cost math. Prices come only from model_catalog rows;
// nothing here knows what any model costs.

export type CatalogEntry = {
  model_id: string;
  effective_from: string; // YYYY-MM-DD
  provider: string; // "anthropic" | "openai"
  display_name: string;
  tier: "top" | "mid" | "small";
  price_input: number; // USD per million tokens
  price_output: number;
  price_cache_read: number;
  price_cache_write_5m: number;
  price_cache_write_1h: number;
  context_window: number | null; // null = not published
  long_context_threshold: number | null;
  long_context_multiplier: number | null;
  long_context_output_multiplier: number | null; // OpenAI: output rises less than input
  fast_multiplier: number | null;
  status: "pending" | "confirmed";
};

export type TokenUsage = {
  input: number;
  output: number;
  cacheRead: number;
  cacheCreation: number;
};

// Telemetry may report dated snapshots ("claude-sonnet-4-5-20250929"),
// context-variant tags ("claude-opus-4-6[1m]") or platform prefixes.
export function normalizeModelId(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^(anthropic\.|us\.anthropic\.|eu\.anthropic\.)/, "")
    .replace(/\[.*\]$/, "")
    .replace(/[@-]\d{8}(-v\d+(:\d+)?)?$/, "");
}

// Latest confirmed row for the model that was in effect at `at`.
// Unknown or unconfirmed models return null: callers must show "unpriced",
// never guess (spec §3: a wrong number on an invoice is the failure to avoid).
export function findEntry(entries: CatalogEntry[], rawModel: string, at: Date): CatalogEntry | null {
  const id = normalizeModelId(rawModel);
  const day = at.toISOString().slice(0, 10);
  let best: CatalogEntry | null = null;
  for (const e of entries) {
    if (e.model_id !== id || e.status !== "confirmed" || e.effective_from > day) continue;
    if (!best || e.effective_from > best.effective_from) best = e;
  }
  return best;
}

export type CacheTtl = "5m" | "1h";

export function costOf(t: TokenUsage, e: CatalogEntry, speed?: string | null, cacheTtl: CacheTtl = "1h"): number {
  const promptTokens = t.input + t.cacheRead + t.cacheCreation;
  const long = e.long_context_threshold != null && e.long_context_multiplier != null && promptTokens > e.long_context_threshold;
  const fast = speed === "fast" && e.fast_multiplier != null ? e.fast_multiplier : 1;
  const mult = (long ? e.long_context_multiplier! : 1) * fast;
  const outMult = (long ? (e.long_context_output_multiplier ?? e.long_context_multiplier!) : 1) * fast;
  const prompt =
    t.input * e.price_input +
    t.cacheRead * e.price_cache_read +
    t.cacheCreation * (cacheTtl === "1h" ? e.price_cache_write_1h : e.price_cache_write_5m);
  return (prompt * mult + t.output * e.price_output * outMult) / 1_000_000;
}

// Telemetry doesn't say which cache TTL a write used. Claude Code's own
// cost_usd does reflect it, so pick the TTL whose catalog price reproduces it.
// Real captures (Oct 2026) matched the 1h rate exactly, hence the default.
// The returned cost is always catalog-derived; the vendor number only selects the TTL.
export function priceRequest(
  t: TokenUsage,
  e: CatalogEntry,
  speed: string | null | undefined,
  vendorCostUsd: number | null | undefined,
): number {
  // OpenAI reports no cost; its default cache retention is the short (30m) one.
  if (e.provider === "openai") return costOf(t, e, speed, "5m");
  const oneHour = costOf(t, e, speed, "1h");
  if (vendorCostUsd == null || t.cacheCreation === 0) return oneHour;
  const fiveMin = costOf(t, e, speed, "5m");
  return Math.abs(fiveMin - vendorCostUsd) < Math.abs(oneHour - vendorCostUsd) ? fiveMin : oneHour;
}
