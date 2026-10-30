import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { serviceClient } from "@/lib/supabase/service";
import type { CatalogEntry } from "@/lib/catalog";

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
export const newIngestToken = () => `tk_${randomBytes(24).toString("base64url")}`;

// Per-instance caches. Exporters send every few seconds, so this saves a DB
// round trip per export. ponytail: a revoked token keeps working for up to
// TOKEN_TTL_MS on warm instances; shorten or add a shared cache if that matters.
const TOKEN_TTL_MS = 60_000;
const CATALOG_TTL_MS = 5 * 60_000;
const tokenCache = new Map<string, { ws: string | null; at: number }>();
let catalogCache: { entries: CatalogEntry[]; at: number } | null = null;

export async function workspaceForToken(token: string): Promise<string | null> {
  const hash = hashToken(token);
  const hit = tokenCache.get(hash);
  if (hit && Date.now() - hit.at < TOKEN_TTL_MS) return hit.ws;
  const { data, error } = await serviceClient()
    .from("ingest_tokens")
    .select("workspace_id")
    .eq("token_hash", hash)
    .is("revoked_at", null)
    .maybeSingle();
  if (error) throw error;
  const ws = data?.workspace_id ?? null;
  tokenCache.set(hash, { ws, at: Date.now() });
  return ws;
}

// "Last used" for the Settings token list. Written at most once per TOUCH_MS per
// token per instance, so exporters sending every few seconds cost ~nothing.
const TOUCH_MS = 5 * 60_000;
const touched = new Map<string, number>();
export async function touchToken(token: string) {
  const hash = hashToken(token);
  if (Date.now() - (touched.get(hash) ?? 0) < TOUCH_MS) return;
  touched.set(hash, Date.now());
  await serviceClient().from("ingest_tokens").update({ last_used_at: new Date().toISOString() }).eq("token_hash", hash);
}

export async function loadCatalog(): Promise<CatalogEntry[]> {
  if (catalogCache && Date.now() - catalogCache.at < CATALOG_TTL_MS) return catalogCache.entries;
  const { data, error } = await serviceClient().from("model_catalog").select("*");
  if (error) throw error;
  // numeric columns can arrive as strings; normalize once here.
  const n = (v: unknown) => (v == null ? null : Number(v));
  const entries = (data ?? []).map((r) => ({
    ...r,
    price_input: Number(r.price_input),
    price_output: Number(r.price_output),
    price_cache_read: Number(r.price_cache_read),
    price_cache_write_5m: Number(r.price_cache_write_5m),
    price_cache_write_1h: Number(r.price_cache_write_1h),
    long_context_multiplier: n(r.long_context_multiplier),
    long_context_output_multiplier: n(r.long_context_output_multiplier),
    context_window: n(r.context_window),
    fast_multiplier: n(r.fast_multiplier),
  })) as CatalogEntry[];
  catalogCache = { entries, at: Date.now() };
  return entries;
}
