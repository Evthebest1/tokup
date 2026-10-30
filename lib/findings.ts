import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { RouteModelPayload } from "@/lib/apply";
import type { CatalogEntry } from "@/lib/catalog";
import { usd } from "@/lib/format";
import type { AppCopy } from "@/lib/i18n/app";
import { modelLabel } from "@/lib/usage";

export type FindingRow = {
  id: string;
  rule_id: string;
  severity: "high" | "medium" | "low";
  params: Record<string, string | number | null>;
  est_weekly_savings_usd: number | null;
  fix_kind: "apply" | "recommend";
  status: string;
  updated_at: string;
};

const SEVERITY_RANK = { high: 0, medium: 1, low: 2 } as const;

export async function readOpenFindings(db: SupabaseClient, ws: string, limit = 100): Promise<FindingRow[]> {
  const { data, error } = await db
    .from("findings")
    .select("id, rule_id, severity, params, est_weekly_savings_usd, fix_kind, status, updated_at")
    .eq("workspace_id", ws)
    .eq("status", "open")
    .limit(limit);
  if (error) throw new Error(`findings: ${error.message}`);
  // Most severe first, then biggest estimated saving.
  return ((data ?? []) as FindingRow[]).sort(
    (a, b) =>
      SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] ||
      Number(b.est_weekly_savings_usd ?? 0) - Number(a.est_weekly_savings_usd ?? 0),
  );
}

export type AppliedFix = FindingRow & {
  action: { payload: RouteModelPayload; applied_at: string; verified_at: string | null; reverted_at: string | null };
};

// Fixes the admin applied: pending verification or verified, newest first.
// Reverted ones drop back to open findings, so they aren't listed here.
export async function readAppliedFixes(db: SupabaseClient, ws: string): Promise<AppliedFix[]> {
  const [findings, actions] = await Promise.all([
    db
      .from("findings")
      .select("id, rule_id, severity, params, est_weekly_savings_usd, fix_kind, status, updated_at")
      .eq("workspace_id", ws)
      .in("status", ["pending_verification", "applied"]),
    db
      .from("applied_actions")
      .select("finding_id, payload, applied_at, verified_at, reverted_at")
      .eq("workspace_id", ws)
      .is("reverted_at", null)
      .order("applied_at", { ascending: false }),
  ]);
  if (findings.error || actions.error) throw new Error(`applied fixes: ${(findings.error ?? actions.error)!.message}`);
  const byFinding = new Map((actions.data ?? []).map((a) => [a.finding_id, a]));
  return ((findings.data ?? []) as FindingRow[])
    .filter((f) => byFinding.has(f.id))
    .map((f) => ({ ...f, action: byFinding.get(f.id) as AppliedFix["action"] }))
    .sort((a, b) => b.action.applied_at.localeCompare(a.action.applied_at));
}

// Fills a rule's localized templates from the numbers stored on the finding.
export function renderFinding(
  f: FindingRow,
  t: AppCopy,
  ctx: { devName: (id: string | null) => string; catalog: CatalogEntry[]; lang: "en" | "fr" },
) {
  const p = f.params;
  const values: Record<string, string> = {
    // Numbers in the reader's locale ("5,5 h" in French).
    ...Object.fromEntries(
      Object.entries(p).map(([k, v]) => [k, v == null ? "" : typeof v === "number" ? v.toLocaleString(ctx.lang === "fr" ? "fr-FR" : "en-US") : String(v)]),
    ),
    project: typeof p.project === "string" ? p.project : t.unknownProject,
    dev: ctx.devName((p.developerId as string | null) ?? null),
    cost: usd(Number(p.sessionCostUsd ?? 0)),
    dayCost: usd(Number(p.dayCostUsd ?? 0)),
    median: usd(Number(p.medianUsd ?? 0)),
    model: p.model ? modelLabel(String(p.model), ctx.catalog) : "",
    suggested: p.suggestedModel ? modelLabel(String(p.suggestedModel), ctx.catalog) : "",
    tool: p.tool === "codex" ? "Codex CLI" : "Claude Code",
    day: p.day
      ? new Date(`${p.day}T00:00:00Z`).toLocaleDateString(ctx.lang === "fr" ? "fr-FR" : "en-US", { month: "short", day: "numeric", timeZone: "UTC" })
      : "",
  };
  // model_routing has one template set per confidence state (general | proven).
  const id = typeof p.confidence === "string" ? `${f.rule_id}_${p.confidence}` : f.rule_id;
  const fill = (key: string) =>
    String((t as Record<string, string>)[`rule_${id}_${key}`] ?? "").replace(/\{(\w+)\}/g, (_, k) => values[k] ?? "");
  return { title: fill("title"), sub: fill("sub"), fix: fill("fix") };
}
