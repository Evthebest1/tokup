import type { CatalogEntry } from "@/lib/catalog";

export type Req = {
  ts: number; // epoch ms
  model: string;
  input: number;
  output: number;
  cacheRead: number;
  cacheCreation: number;
  cost: number; // catalog-priced USD; 0 when unpriced
};

export type Sess = {
  id: string;
  developerId: string | null;
  project: string | null;
  reqs: Req[]; // sorted by ts
  cost: number;
  primaryModel: string | null;
  tool?: "claude_code" | "codex"; // absent = claude_code
  toolCalls?: number; // tool_result events, when loaded (learned rules only)
  toolFails?: number;
};

export type RuleContext = {
  now: Date;
  sessions: Sess[]; // sessions with requests in the lookback window
  daily: { day: string; cost: number }[]; // workspace cost per UTC day, lookback + baseline
  catalog: CatalogEntry[];
  // Learned rules: the account's own longer history (LEARNED.lookbackDays),
  // with tool stats, and per-rule floor multipliers learned from its feedback.
  history?: Sess[];
  tuning?: Partial<Record<RuleId, number>>;
};

// oversized_model and learned_routing are retired (merged into model_routing);
// kept so findings stored under them still type-check and render.
export type RuleId = "stale_session" | "cache_spike" | "context_resend" | "outlier_task" | "model_routing" | "oversized_model" | "learned_routing";

// A rule's USD floor, raised for accounts that keep dismissing its findings.
export const floorUsd = (ctx: RuleContext, rule: RuleId, usd: number) => usd * (ctx.tuning?.[rule] ?? 1);

// params hold the numbers the UI renders into localized copy; no prose here.
export type Finding = {
  ruleId: RuleId;
  severity: "high" | "medium" | "low";
  subjectType: "session" | "day" | "workspace";
  subjectId: string;
  params: Record<string, string | number | null>;
  estWeeklySavingsUsd: number | null;
  fixKind: "apply" | "recommend";
  dedupeKey: string;
};

export const median = (xs: number[]) => {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export const round2 = (n: number) => Math.round(n * 100) / 100;

// ISO-8601 week label ("2026-W44"). Findings about recurring patterns are keyed
// by week so a dismissed finding stays dismissed for that week only.
export function isoWeek(d: Date) {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((t.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${t.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}
