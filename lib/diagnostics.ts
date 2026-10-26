import "server-only";
import { cache } from "react";
import type { CatalogEntry } from "@/lib/catalog";
import { loadCatalog } from "@/lib/ingest/store";
import { runRules } from "@/lib/rules";
import { CACHE_SPIKE, LOOKBACK_DAYS, RERUN_AFTER_MINUTES } from "@/lib/rules/thresholds";
import type { Req, Sess } from "@/lib/rules/types";
import { serviceClient } from "@/lib/supabase/service";

const PAGE = 1000; // Supabase's default max rows per request

// Runs every Diagnose rule for one workspace over the last LOOKBACK_DAYS and
// upserts the findings. Callers must already have established that the
// workspace belongs to them (session) or be the cron job.
export async function runDiagnostics(ws: string, now = new Date()) {
  const db = serviceClient();
  const from = new Date(now.getTime() - LOOKBACK_DAYS * 86_400_000);
  const dailyFrom = new Date(from.getTime() - (CACHE_SPIKE.baselineDays + 1) * 86_400_000);

  const [catalog, reqRows, sessRows, daily] = await Promise.all([
    loadCatalog(),
    pageAll((a, b) =>
      db.from("api_requests")
        .select("session_id, ts, model, input_tokens, output_tokens, cache_read_tokens, cache_creation_tokens, cost_usd")
        .eq("workspace_id", ws).gte("ts", from.toISOString()).order("ts").range(a, b),
    ),
    pageAll((a, b) =>
      db.from("sessions").select("id, developer_id, project").eq("workspace_id", ws).gte("last_event_at", from.toISOString()).order("id").range(a, b),
    ),
    db.rpc("usage_daily", { ws, p_from: dailyFrom.toISOString(), p_to: now.toISOString() }),
  ]);
  if (daily.error) throw new Error(`usage_daily: ${daily.error.message}`);

  const sessions = buildSessions(reqRows, sessRows);
  const byDay = new Map<string, number>();
  for (const r of daily.data ?? []) byDay.set(r.day, (byDay.get(r.day) ?? 0) + Number(r.cost_usd));

  const findings = runRules({
    now,
    sessions,
    daily: [...byDay].map(([day, cost]) => ({ day, cost })).sort((a, b) => a.day.localeCompare(b.day)),
    catalog: catalog as CatalogEntry[],
  });

  if (findings.length) {
    // status is omitted on purpose: a re-detected finding keeps "dismissed"/"applied".
    const { error } = await db.from("findings").upsert(
      findings.map((f) => ({
        workspace_id: ws,
        rule_id: f.ruleId,
        severity: f.severity,
        subject_type: f.subjectType,
        subject_id: f.subjectId,
        params: f.params,
        est_weekly_savings_usd: f.estWeeklySavingsUsd,
        fix_kind: f.fixKind,
        dedupe_key: f.dedupeKey,
        updated_at: now.toISOString(),
      })),
      { onConflict: "workspace_id,dedupe_key" },
    );
    if (error) throw new Error(`findings upsert: ${error.message}`);
  }
  await db.from("workspaces").update({ diagnostics_ran_at: now.toISOString() }).eq("id", ws);
  return findings.length;
}

// Re-run only when the last run is stale, so page loads stay cheap. cache():
// the layout and the page render in parallel; both await the same run.
export const ensureFreshDiagnostics = cache(async (ws: string, ranAt: string | null) => {
  if (ranAt && Date.now() - Date.parse(ranAt) < RERUN_AFTER_MINUTES * 60_000) return;
  try {
    await runDiagnostics(ws);
  } catch (e) {
    // A failed run must not take the dashboard down; the next load retries.
    console.error("runDiagnostics failed", { ws, message: (e as Error).message });
  }
});

type ReqRow = {
  session_id: string; ts: string; model: string; input_tokens: number; output_tokens: number;
  cache_read_tokens: number; cache_creation_tokens: number; cost_usd: number | null;
};
type SessRow = { id: string; developer_id: string | null; project: string | null };

export function buildSessions(reqRows: ReqRow[], sessRows: SessRow[]): Sess[] {
  const meta = new Map(sessRows.map((s) => [s.id, s]));
  const grouped = new Map<string, Req[]>();
  for (const r of reqRows) {
    const list = grouped.get(r.session_id) ?? [];
    list.push({
      ts: Date.parse(r.ts),
      model: r.model,
      input: Number(r.input_tokens),
      output: Number(r.output_tokens),
      cacheRead: Number(r.cache_read_tokens),
      cacheCreation: Number(r.cache_creation_tokens),
      cost: Number(r.cost_usd ?? 0),
    });
    grouped.set(r.session_id, list);
  }
  return [...grouped].map(([id, reqs]) => {
    reqs.sort((a, b) => a.ts - b.ts);
    const counts = new Map<string, number>();
    for (const r of reqs) counts.set(r.model, (counts.get(r.model) ?? 0) + 1);
    const primaryModel = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    const m = meta.get(id);
    return {
      id,
      developerId: m?.developer_id ?? null,
      project: m?.project ?? null,
      reqs,
      cost: reqs.reduce((s, r) => s + r.cost, 0),
      primaryModel,
    };
  });
}

// ponytail: pulls the whole lookback into memory; fine for v1 team sizes.
// Move the per-session aggregation into SQL if a workspace outgrows it.
async function pageAll<T>(query: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>) {
  const rows: T[] = [];
  for (let start = 0; ; start += PAGE) {
    const { data, error } = await query(start, start + PAGE - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) return rows;
  }
}
