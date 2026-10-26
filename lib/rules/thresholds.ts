// ─────────────────────────────────────────────────────────────────────────
// Diagnose rule thresholds — PROVISIONAL.
//
// These are informed starting guesses, not validated numbers. They come from
// the X-mining / research evidence in the spec (§4, §9) and common sense, and
// must be retuned once real usage data exists (watch: findings dismissed as
// noise → loosen; real waste not flagged → tighten). Every number any rule
// uses lives here; rule files contain no inline thresholds.
// ─────────────────────────────────────────────────────────────────────────

/** How far back every rule looks. */
export const LOOKBACK_DAYS = 7;

// 1. Forgotten / stale session ("61% of a week's usage from one forgotten session")
export const STALE = {
  /** Session spans at least this long from first to last request. */
  minSpanHours: 4,
  /** …with at least one idle gap this long between requests (left open, then resumed). */
  minIdleGapMinutes: 60,
  /** …and accounts for at least this share of its developer's spend over the lookback. */
  minShareOfDeveloperSpend: 0.3,
  /** Share at or above which the finding is "high" severity. */
  highShareOfDeveloperSpend: 0.5,
  /** Ignore sessions cheaper than this (USD) — not worth anyone's attention. */
  minSessionCostUsd: 2,
};

// 2. Cache-cost spike ("84% of a 20x spike was cache reads/writes")
export const CACHE_SPIKE = {
  /** Day's cache read + write cost is at least this share of the day's cost… */
  minCacheShare: 0.6,
  /** …and the day's cost is at least this multiple of the trailing median day. */
  minMultipleOfMedian: 3,
  /** Multiple at or above which the finding is "high" severity. */
  highMultipleOfMedian: 10,
  /** Days of history the median is taken over (days before the spike day). */
  baselineDays: 14,
  /** Need at least this many days with usage in the baseline to call anything a spike. */
  minBaselineDaysWithUsage: 5,
  /** Ignore days cheaper than this (USD). */
  minDayCostUsd: 5,
};

// 3. Expensive model for a simple task
export const OVERSIZED = {
  /** A session is "simple" with fewer requests than this… */
  maxRequests: 10,
  /** …and less total output than this many tokens. */
  maxOutputTokens: 5_000,
  /** Flag a project only once this many simple top-tier sessions recur in the lookback. */
  minSessions: 3,
  /** Model suggested instead (must exist in the confirmed ModelCatalog to price savings). */
  suggestedModel: "claude-sonnet-5-5",
  /** Ignore when the estimated weekly saving is below this (USD). */
  minWeeklySavingsUsd: 1,
};

// 4. Repeated large context re-sent without caching
export const RESEND = {
  /** A request "re-sends context" when uncached prompt tokens (input + cache writes) exceed this… */
  minUncachedPromptTokens: 20_000,
  /** …while cache reads cover less than this share of the prompt. */
  maxCacheHitShare: 0.2,
  /** Flag a session with at least this many such requests. */
  minRepeats: 3,
  /** Severity "high" from this many repeats. */
  highRepeats: 10,
  /** Ignore when the estimated saving is below this (USD). */
  minSavingsUsd: 1,
};

// 5. Outlier task (no root cause yet — just don't let it go unnoticed)
export const OUTLIER = {
  /** Most expensive session is at least this multiple of the median session… */
  minMultipleOfMedian: 3,
  /** …among at least this many sessions in the lookback… */
  minSessions: 5,
  /** …and costs at least this much (USD). */
  minSessionCostUsd: 1,
};

/** Re-run rules for a workspace when the last run is older than this. */
export const RERUN_AFTER_MINUTES = 60;
