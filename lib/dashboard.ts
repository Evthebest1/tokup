import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CatalogEntry } from "@/lib/catalog";
import type { DailyRow } from "@/lib/usage";

// Server-side reads for the dashboard, run as the signed-in admin (RLS applies).

export async function readCatalog(db: SupabaseClient): Promise<CatalogEntry[]> {
  const { data, error } = await db.from("model_catalog").select("model_id, display_name, tier, status, effective_from");
  if (error) throw new Error(`catalog: ${error.message}`);
  return (data ?? []) as CatalogEntry[];
}

export async function readDaily(db: SupabaseClient, ws: string, from: Date, to: Date): Promise<DailyRow[]> {
  const { data, error } = await db.rpc("usage_daily", { ws, p_from: from.toISOString(), p_to: to.toISOString() });
  if (error) throw new Error(`usage_daily: ${error.message}`);
  return (data ?? []) as DailyRow[];
}

export type SessionRow = {
  id: string;
  developer_id: string | null;
  project: string | null;
  started_at: string;
  request_count: number;
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  cache_creation_tokens: number;
  cost_usd: number;
  primary_model: string | null;
};

// models: the raw telemetry ids for one catalog model (snapshots like
// "…-20251001" included). Exact match — a prefix would let "claude-opus-5"
// also catch "claude-opus-5-5".
export type SessionFilters = { models?: string[]; developer?: string; project?: string };

// ponytail: session_stats aggregates on read; fine at v1 volumes. Materialize
// per-session totals at ingest if this page gets slow.
export async function readSessions(
  db: SupabaseClient,
  ws: string,
  from: Date,
  opts: { orderBy: "started_at" | "cost_usd"; limit: number; filters?: SessionFilters },
): Promise<SessionRow[]> {
  let q = db.from("session_stats").select("*").eq("workspace_id", ws).gte("started_at", from.toISOString());
  const f = opts.filters ?? {};
  if (f.developer) q = q.eq("developer_id", f.developer);
  if (f.project) q = f.project === "__none" ? q.is("project", null) : q.eq("project", f.project);
  if (f.models) q = q.in("primary_model", f.models);
  const { data, error } = await q.order(opts.orderBy, { ascending: false }).limit(opts.limit);
  if (error) throw new Error(`sessions: ${error.message}`);
  return (data ?? []).map((r) => ({ ...r, cost_usd: Number(r.cost_usd) })) as SessionRow[];
}

export async function countSessions(db: SupabaseClient, ws: string, from: Date) {
  const { count, error } = await db
    .from("sessions")
    .select("id", { count: "exact", head: true })
    .eq("workspace_id", ws)
    .gte("started_at", from.toISOString());
  if (error) throw new Error(`session count: ${error.message}`);
  return count ?? 0;
}

export async function readDevelopers(db: SupabaseClient, ws: string) {
  const { data, error } = await db.from("developers").select("id, email, display_name").eq("workspace_id", ws).order("email");
  if (error) throw new Error(`developers: ${error.message}`);
  return data ?? [];
}

// Telemetry without a Claude account carries only an anonymous id ("anon:…").
export function developerName(email: string | null | undefined, unknown: string) {
  if (!email) return unknown;
  return email.startsWith("anon:") ? `${unknown} · ${email.slice(5, 11)}` : email;
}

export async function readConnection(db: SupabaseClient, ws: string) {
  const { data } = await db
    .from("integrations")
    .select("status, last_event_at")
    .eq("workspace_id", ws)
    .eq("kind", "claude_code_otel")
    .maybeSingle();
  return data;
}
