// Read-only: runs the Diagnose rules for one workspace in memory and prints the
// findings, without writing anything. Usage: npx tsx scripts/dry-run-rules.mts <workspace-id>
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import type { CatalogEntry } from "@/lib/catalog";
import { runRules } from "@/lib/rules";
import { LEARNED, LOOKBACK_DAYS } from "@/lib/rules/thresholds";
import type { Req, Sess } from "@/lib/rules/types";

for (const l of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = l.match(/^([A-Z_]+)=(.*)$/);
  if (m) process.env[m[1]] ??= m[2].replace(/^"|"$/g, "");
}
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
const ws = process.argv[2];
const now = new Date();
const histFrom = new Date(now.getTime() - LEARNED.lookbackDays * 86_400_000).toISOString();
const from = now.getTime() - LOOKBACK_DAYS * 86_400_000;

const [{ data: catalog }, { data: reqs }, { data: sess }, { data: tools }] = await Promise.all([
  db.from("model_catalog").select("*"),
  db.from("api_requests").select("session_id, ts, model, input_tokens, output_tokens, cache_read_tokens, cache_creation_tokens, cost_usd").eq("workspace_id", ws).gte("ts", histFrom).limit(10000),
  db.from("sessions").select("id, developer_id, project, tool").eq("workspace_id", ws),
  db.from("tool_events").select("session_id, success").eq("workspace_id", ws).gte("ts", histFrom).limit(10000),
]);
const num = (v: unknown) => (v == null ? null : Number(v));
const cat = (catalog ?? []).map((r) => ({
  ...r, price_input: +r.price_input, price_output: +r.price_output, price_cache_read: +r.price_cache_read,
  price_cache_write_5m: +r.price_cache_write_5m, price_cache_write_1h: +r.price_cache_write_1h,
  long_context_multiplier: num(r.long_context_multiplier), long_context_output_multiplier: num(r.long_context_output_multiplier), fast_multiplier: num(r.fast_multiplier),
})) as CatalogEntry[];

const meta = new Map((sess ?? []).map((s) => [s.id, s]));
const tc = new Map<string, { calls: number; fails: number }>();
for (const t of tools ?? []) {
  const c = tc.get(t.session_id) ?? { calls: 0, fails: 0 };
  c.calls += 1;
  if (t.success === false) c.fails += 1;
  tc.set(t.session_id, c);
}
const build = (rows: typeof reqs): Sess[] => {
  const g = new Map<string, Req[]>();
  for (const r of rows ?? []) {
    const list = g.get(r.session_id) ?? [];
    list.push({ ts: Date.parse(r.ts), model: r.model, input: +r.input_tokens, output: +r.output_tokens, cacheRead: +r.cache_read_tokens, cacheCreation: +r.cache_creation_tokens, cost: +(r.cost_usd ?? 0) });
    g.set(r.session_id, list);
  }
  return [...g].map(([id, rs]) => {
    rs.sort((a, b) => a.ts - b.ts);
    const counts = new Map<string, number>();
    for (const r of rs) counts.set(r.model, (counts.get(r.model) ?? 0) + 1);
    const m = meta.get(id);
    return {
      id, developerId: m?.developer_id ?? null, project: m?.project ?? null, tool: m?.tool ?? "claude_code", reqs: rs,
      cost: rs.reduce((s, r) => s + r.cost, 0), primaryModel: [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null,
      toolCalls: tc.get(id)?.calls ?? 0, toolFails: tc.get(id)?.fails ?? 0,
    };
  });
};

const findings = runRules({
  now,
  sessions: build((reqs ?? []).filter((r) => Date.parse(r.ts) >= from)),
  history: build(reqs),
  daily: [],
  catalog: cat,
  tuning: {},
});
console.log(JSON.stringify(findings.map((f) => ({ rule: f.ruleId, params: f.params, weekly: f.estWeeklySavingsUsd })), null, 1));
