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

// 3. Model routing, general-guidance state: an expensive model on a simple task
export const OVERSIZED = {
  /** A session is "simple" with fewer requests than this… */
  maxRequests: 10,
  /** …and less total output than this many tokens. */
  maxOutputTokens: 5_000,
  /** Flag a project only once this many simple top-tier sessions recur in the lookback. */
  minSessions: 3,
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

/** General-guidance target per tool: the mid tier, priced from the confirmed
 *  ModelCatalog. Never crosses tools. Decided (Evan, 2026-10-30): the unproven
 *  state is a conservative, consistent one-tier step-down for both tools, so
 *  Codex gets GPT-6.1 Sol (Sonnet's price tier), not the cheaper Terra. */
export const ROUTING_TARGET = { claude_code: "claude-sonnet-5-5", codex: "gpt-6.1-sol" } as const;

// 6. Model routing, proven state — learned from the account's own history (addendum §2)
export const LEARNED = {
  /** History the account's own patterns are learned from. */
  lookbackDays: 28,
  /** Top-tier sessions count as "recent" within this window (was 7: too tight
   *  for someone who reaches for the top tier every couple of weeks). */
  recentDays: 14,
  /** Need at least this many of the account's own sessions of the same shape on a cheaper model… */
  minProofSessions: 5,
  /** …and at least this many top-tier sessions of that shape in the last LOOKBACK_DAYS. */
  minSessions: 3,
  /** Compare tool success rates only with at least this many tool calls on each side… */
  minToolCalls: 10,
  /** …and accept the cheaper model only if its rate is at most this much lower. */
  maxSuccessDrop: 0.05,
  /** Session shape buckets: request count and total output tokens (upper bounds, exclusive). */
  requestBuckets: [6, 21, 61],
  outputBuckets: [2_000, 10_000, 50_000],
  /** Ignore when the estimated weekly saving is below this (USD). */
  minWeeklySavingsUsd: 1,
};

// Per-account tuning from feedback: a rule whose findings keep being dismissed
// (and never applied) gets its USD floor multiplied, so it speaks up less.
export const TUNING = {
  /** Feedback window. */
  lookbackDays: 28,
  /** Dismissals (with no applied fix) that double the floor; twice this quadruples it. */
  dismissalsToRaise: 3,
};

/** Re-run rules for a workspace when the last run is older than this. */
export const RERUN_AFTER_MINUTES = 60;
