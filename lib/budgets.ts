import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { FindingRow } from "@/lib/findings";
import { forecast, inScope, TRAILING_DAYS, type ScopeRow } from "@/lib/forecast";
import { monthWindow } from "@/lib/usage";

export type Budget = {
  id: string;
  name: string;
  scope: "workspace" | "project" | "developer";
  scope_value: string | null;
  cap_usd: number | null;
  cap_tokens: number | null;
  session_cap_usd: number | null;
  alert_thresholds: number[];
};

// Findings carry project / developer in params; a budget's "if fixed" line
// only counts savings from findings inside its scope.
export function savingsInScope(b: Budget, findings: FindingRow[]) {
  return findings
    .filter((f) => {
      const project = (f.params.project as string | null | undefined) ?? null;
      const developer = (f.params.developerId as string | null | undefined) ?? null;
      if (b.scope === "workspace") return true;
      // Day-level findings (cache spikes) have no project/developer: workspace only.
      if (b.scope === "project") return f.params.project !== undefined && (project ?? "__none") === b.scope_value;
      return developer != null && developer === b.scope_value;
    })
    .reduce((s, f) => s + Number(f.est_weekly_savings_usd ?? 0), 0);
}

export async function readBudgetViews(db: SupabaseClient, ws: string, findings: FindingRow[], now = new Date()) {
  const w = monthWindow(now);
  const from = new Date(w.start.getTime() - TRAILING_DAYS * 86_400_000);
  const [budgets, rows, sessions] = await Promise.all([
    db.from("budgets").select("id, name, scope, scope_value, cap_usd, cap_tokens, session_cap_usd, alert_thresholds").eq("workspace_id", ws).order("created_at"),
    db.rpc("usage_daily_by_scope", { ws, p_from: from.toISOString(), p_to: now.toISOString() }),
    db.from("session_stats").select("project, developer_id, cost_usd").eq("workspace_id", ws).gte("started_at", w.start.toISOString()).limit(2000),
  ]);
  if (budgets.error) throw new Error(`budgets: ${budgets.error.message}`);
  if (rows.error) throw new Error(`usage_daily_by_scope: ${rows.error.message}`);

  return ((budgets.data ?? []) as Budget[]).map((b) => {
    const metric = b.cap_usd != null ? ("usd" as const) : ("tokens" as const);
    const cap = Number(metric === "usd" ? b.cap_usd : b.cap_tokens);
    const f = forecast({
      rows: (rows.data ?? []) as ScopeRow[],
      budget: b,
      metric,
      cap,
      weeklySavingsUsd: savingsInScope(b, findings),
      monthStart: w.start,
      monthEnd: w.end,
      now,
    });
    const overCeiling =
      b.session_cap_usd != null
        ? (sessions.data ?? []).filter((s) => inScope(s, b) && Number(s.cost_usd) > Number(b.session_cap_usd)).length
        : 0;
    return { budget: b, metric, cap, forecast: f, overCeiling, window: w };
  });
}

export type BudgetView = Awaited<ReturnType<typeof readBudgetViews>>[number];
