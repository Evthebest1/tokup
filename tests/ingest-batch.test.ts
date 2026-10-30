import { expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { parseLogs, parseOtlpJson, type OtlpLogsPayload } from "@/lib/ingest/otlp";
import fixture from "./fixtures/otlp-logs.json";
import { testDb } from "./db";

const WS_A = "00000000-0000-0000-0000-00000000000a";
const WS_B = "00000000-0000-0000-0000-00000000000b";

test("ingest_batch is idempotent and never crosses workspaces", async () => {
  const db = await testDb();
  await db.exec(`insert into workspaces (id, name) values ('${WS_A}', 'A'), ('${WS_B}', 'B')`);
  const parsed = parseLogs(fixture as OtlpLogsPayload);
  const batch = { ...parsed, requests: parsed.requests.map((r) => ({ ...r, costUsd: 0.01 })) };

  // OTLP exporters retry: applying the same batch twice must not duplicate.
  await db.query("select ingest_batch($1, $2)", [WS_A, JSON.stringify(batch)]);
  await db.query("select ingest_batch($1, $2)", [WS_A, JSON.stringify(batch)]);

  const counts = await db.query<{ s: number; r: number; t: number; d: number }>(`
    select (select count(*) from sessions)::int s, (select count(*) from api_requests)::int r,
           (select count(*) from tool_events)::int t, (select count(*) from developers)::int d`);
  expect(counts.rows[0]).toEqual({ s: 1, r: 3, t: 1, d: 1 });

  const stats = await db.query<{ request_count: string; cost_usd: string; cache_creation_tokens: string }>(
    "select request_count, cost_usd, cache_creation_tokens from session_stats",
  );
  expect(Number(stats.rows[0].request_count)).toBe(3);
  expect(Number(stats.rows[0].cost_usd)).toBeCloseTo(0.03, 6);
  expect(Number(stats.rows[0].cache_creation_tokens)).toBe(27214 + 4046);

  // Workspace B replaying A's session id (leaked/guessed) can't attach data to it.
  const hostile = { ...batch, requests: batch.requests.map((r) => ({ ...r, id: `evil-${r.id}` })) };
  await db.query("select ingest_batch($1, $2)", [WS_B, JSON.stringify(hostile)]);
  const after = await db.query<{ ws: string; n: number }>(
    "select workspace_id ws, count(*)::int n from api_requests group by 1",
  );
  expect(after.rows).toEqual([{ ws: WS_A, n: 3 }]);

  const integ = await db.query<{ status: string }>("select status from integrations where workspace_id = $1", [WS_A]);
  expect(integ.rows[0].status).toBe("connected");
});

test("Codex and Claude Code sessions land side by side, each tool with its own integration", async () => {
  const db = await testDb();
  await db.exec(`insert into workspaces (id, name) values ('${WS_A}', 'A')`);
  const cc = parseLogs(fixture as OtlpLogsPayload);
  const cx = parseLogs(parseOtlpJson(readFileSync(new URL("./fixtures/codex-otlp-logs.json", import.meta.url), "utf8")));
  for (const p of [cc, cx]) {
    const batch = { ...p, requests: p.requests.map((r) => ({ ...r, costUsd: 0.01 })) };
    await db.query("select ingest_batch($1, $2)", [WS_A, JSON.stringify(batch)]);
  }
  const tools = await db.query<{ tool: string; n: number }>(
    "select tool, count(*)::int n from session_stats group by 1 order by 1",
  );
  expect(tools.rows).toEqual([{ tool: "claude_code", n: 1 }, { tool: "codex", n: 1 }]);
  const integ = await db.query<{ kind: string }>("select kind from integrations where workspace_id = $1 order by 1", [WS_A]);
  expect(integ.rows.map((r) => r.kind)).toEqual(["claude_code_otel", "codex_otel"]);
});
