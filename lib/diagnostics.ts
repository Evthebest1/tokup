import "server-only";
import { cache } from "react";
import { routeModelVerified, type RouteModelPayload } from "@/lib/apply";
import { entitled } from "@/lib/billing";
import type { CatalogEntry } from "@/lib/catalog";
import { loadCatalog } from "@/lib/ingest/store";
import { runRules } from "@/lib/rules";
import { reopenOnUpgrade } from "@/lib/rules/model-routing";
import { CACHE_SPIKE, LEARNED, LOOKBACK_DAYS, RERUN_AFTER_MINUTES, TUNING } from "@/lib/rules/thresholds";
import { tuningFrom } from "@/lib/rules/tuning";
import type { Req, Sess } from "@/lib/rules/types";
import { serviceClient } from "@/lib/supabase/service";

const PAGE = 1000; // Supabase's default max rows per request

// Runs every Diagnose rule for one workspace over the last LOOKBACK_DAYS and
// upserts the findings. Callers must already have established that the
// workspace belongs to them (session) or be the cron job.
export async function runDiagnostics(ws: string, now = new Date()) {
  const db = serviceClient();
  const from = new Date(now.getTime() - LOOKBACK_DAYS * 86_400_000);
  const histFrom = new Date(now.getTime() - LEARNED.lookbackDays * 86_400_000);
  const dailyFrom = new Date(from.getTime() - (CACHE_SPIKE.baselineDays + 1) * 86_400_000);

  const [catalog, reqRows, sessRows, toolRows, feedback, daily, billing] = await Promise.all([
    loadCatalog(),
    pageAll((a, b) =>
      db.from("api_requests")
        .select("session_id, ts, model, input_tokens, output_tokens, cache_read_tokens, cache_creation_tokens, cost_usd")
        .eq("workspace_id", ws).gte("ts", histFrom.toISOString()).order("ts").range(a, b),
    ),
    pageAll((a, b) =>
      db.from("sessions").select("id, developer_id, project, tool").eq("workspace_id", ws).gte("last_event_at", histFrom.toISOString()).order("id").range(a, b),
    ),
    pageAll((a, b) =>
      db.from("tool_events").select("session_id, success").eq("workspace_id", ws).gte("ts", histFrom.toISOString()).order("id").range(a, b),
    ),
    pageAll((a, b) =>
      db.from("findings").select("rule_id, status").eq("workspace_id", ws)
        .gte("updated_at", new Date(now.getTime() - TUNING.lookbackDays * 86_400_000).toISOString()).order("id").range(a, b),
    ),
    db.rpc("usage_daily", { ws, p_from: dailyFrom.toISOString(), p_to: now.toISOString() }),
    db.from("workspaces").select("plan, subscription_status").eq("id", ws).single(),
  ]);
  if (daily.error) throw new Error(`usage_daily: ${daily.error.message}`);

  // Existing rules see only the lookback; learned rules see the longer history.
  const sessions = buildSessions(reqRows.filter((r) => Date.parse(r.ts) >= from.getTime()), sessRows);
  const history = buildSessions(reqRows, sessRows, toolRows);
  const byDay = new Map<string, number>();
  for (const r of daily.data ?? []) byDay.set(r.day, (byDay.get(r.day) ?? 0) + Number(r.cost_usd));

  // Model routing is an Individual/Team feature (decision 2026-10-30).
  const routing = entitled(billing.data, "model_routing");
  const findings = runRules({
    now,
    sessions,
    daily: [...byDay].map(([day, cost]) => ({ day, cost })).sort((a, b) => a.day.localeCompare(b.day)),
    catalog: catalog as CatalogEntry[],
    history,
    tuning: tuningFrom(feedback),
  }).filter((f) => routing || f.ruleId !== "model_routing");

  if (findings.length) {
    // Read before the upsert overwrites params: which dismissed general-guidance
    // findings are now proven, and so reopen once.
    const upgraded = findings.filter((f) => f.ruleId === "model_routing" && f.params.confidence === "proven");
    const { data: prior, error: priorErr } = upgraded.length
      ? await db.from("findings").select("dedupe_key, status, params").eq("workspace_id", ws).in("dedupe_key", upgraded.map((f) => f.dedupeKey))
      : { data: [], error: null };
    if (priorErr) throw new Error(`findings read: ${priorErr.message}`);
    const reopen = reopenOnUpgrade(prior ?? [], findings);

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
    if (reopen.length) {
      await db.from("findings").update({ status: "open" }).eq("workspace_id", ws).in("dedupe_key", reopen).eq("status", "dismissed");
    }
  }
  await db.from("workspaces").update({ diagnostics_ran_at: now.toISOString() }).eq("id", ws);
  return findings.length;
}

// Re-run only when the last run is stale, so page loads stay cheap. Pending
// fixes are checked on every load (one small query) so "applied" shows up as
// soon as telemetry proves it. cache(): layout and page share one run.
export const ensureFreshDiagnostics = cache(async (ws: string, ranAt: string | null) => {
  try {
    await verifyAppliedFixes(ws);
    if (ranAt && Date.now() - Date.parse(ranAt) < RERUN_AFTER_MINUTES * 60_000) return;
    await runDiagnostics(ws);
  } catch (e) {
    // A failed run must not take the dashboard down; the next load retries.
    console.error("diagnostics refresh failed", { ws, message: (e as Error).message });
  }
});

// Marks a pending fix applied once telemetry shows it took effect.
export async function verifyAppliedFixes(ws: string) {
  const db = serviceClient();
  const { data: pending, error } = await db
    .from("applied_actions")
    .select("id, finding_id, payload, applied_at")
    .eq("workspace_id", ws)
    .eq("action", "route_model")
    .is("verified_at", null)
    .is("reverted_at", null);
  if (error) throw new Error(`applied_actions: ${error.message}`);

  for (const a of pending ?? []) {
    const payload = a.payload as RouteModelPayload;
    let q = db
      .from("api_requests")
      .select("ts, model, sessions!inner(project)")
      .eq("workspace_id", ws)
      .gt("ts", a.applied_at)
      .limit(500);
    q = payload.project == null ? q.is("sessions.project", null) : q.eq("sessions.project", payload.project);
    const { data: reqs, error: reqErr } = await q;
    if (reqErr) throw new Error(`verify fix: ${reqErr.message}`);
    const rows = (reqs ?? []).map((r) => {
      const s = r.sessions as unknown as { project: string | null } | { project: string | null }[];
      return { ts: r.ts, model: r.model, project: (Array.isArray(s) ? s[0]?.project : s?.project) ?? null };
    });
    if (!routeModelVerified(payload, a.applied_at, rows)) continue;
    const now = new Date().toISOString();
    await db.from("applied_actions").update({ verified_at: now }).eq("id", a.id);
    await db.from("findings").update({ status: "applied", updated_at: now }).eq("id", a.finding_id);
  }
}

type ReqRow = {
  session_id: string; ts: string; model: string; input_tokens: number; output_tokens: number;
  cache_read_tokens: number; cache_creation_tokens: number; cost_usd: number | null;
};
type SessRow = { id: string; developer_id: string | null; project: string | null; tool?: "claude_code" | "codex" };

export function buildSessions(reqRows: ReqRow[], sessRows: SessRow[], toolRows?: { session_id: string; success: boolean | null }[]): Sess[] {
  const meta = new Map(sessRows.map((s) => [s.id, s]));
  const tools = new Map<string, { calls: number; fails: number }>();
  for (const t of toolRows ?? []) {
    const c = tools.get(t.session_id) ?? { calls: 0, fails: 0 };
    c.calls += 1;
    if (t.success === false) c.fails += 1;
    tools.set(t.session_id, c);
  }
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
      tool: m?.tool ?? "claude_code",
      reqs,
      cost: reqs.reduce((s, r) => s + r.cost, 0),
      primaryModel,
      ...(toolRows && { toolCalls: tools.get(id)?.calls ?? 0, toolFails: tools.get(id)?.fails ?? 0 }),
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
