// Tokup's hosted ingestion endpoint: receives Claude Code's and Codex's
// OpenTelemetry log exports (OTLP/HTTP, JSON encoding). Claude Code appends
// /v1/logs to the OTEL_EXPORTER_OTLP_ENDPOINT we give admins (…/api/ingest/otlp);
// Codex is given the full …/v1/logs URL.
//
// Raw bodies can carry code (Codex always exports tool-call arguments). Nothing
// may read, log or forward the raw body: it goes straight into parseOtlpJson,
// which drops every attribute Tokup doesn't use. Middleware never runs here
// (see middleware.ts matcher), and no log drain or error tracker may capture
// request bodies for /api/ingest (house rule in CLAUDE.md).
import { gunzipSync } from "node:zlib";
import { after, NextResponse, type NextRequest } from "next/server";
import { maybeCheckBudgetAlerts } from "@/lib/alerts";
import { findEntry, priceRequest } from "@/lib/catalog";
import { parseLogs, parseOtlpJson, type OtlpLogsPayload } from "@/lib/ingest/otlp";
import { loadCatalog, touchToken, workspaceForToken } from "@/lib/ingest/store";
import { serviceClient } from "@/lib/supabase/service";

const MAX_BYTES = 5 * 1024 * 1024;

const fail = (status: number, message: string) => NextResponse.json({ error: message }, { status });

export async function POST(req: NextRequest) {
  const token = req.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (!token) return fail(401, "missing bearer token");

  if (!req.headers.get("content-type")?.includes("application/json")) {
    return fail(415, "set OTEL_EXPORTER_OTLP_PROTOCOL=http/json");
  }
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES) return fail(413, "payload too large");

  const ws = await workspaceForToken(token);
  if (!ws) return fail(401, "invalid token");
  after(() => touchToken(token).catch((e) => console.error("token touch failed", { ws, message: (e as Error).message })));

  let payload: OtlpLogsPayload;
  try {
    let buf = Buffer.from(await req.arrayBuffer());
    if (buf.length > MAX_BYTES) return fail(413, "payload too large");
    // maxOutputLength guards against decompression bombs.
    if (req.headers.get("content-encoding") === "gzip") buf = gunzipSync(buf, { maxOutputLength: MAX_BYTES });
    payload = parseOtlpJson(buf.toString("utf8"));
  } catch {
    return fail(400, "invalid OTLP JSON");
  }

  const { sessions, requests, tools } = parseLogs(payload);
  if (sessions.length === 0) return NextResponse.json({});

  const catalog = await loadCatalog();
  const priced = requests.map((r) => {
    const entry = findEntry(catalog, r.model, new Date(r.ts));
    const tokens = { input: r.input, output: r.output, cacheRead: r.cacheRead, cacheCreation: r.cacheCreation };
    // null = model not in the confirmed catalog: stored unpriced, never guessed.
    return { ...r, costUsd: entry ? priceRequest(tokens, entry, r.speed, r.vendorCostUsd) : null };
  });

  const { error } = await serviceClient().rpc("ingest_batch", {
    ws,
    batch: { sessions, requests: priced, tools },
  });
  if (error) {
    console.error("ingest_batch failed", { ws, code: error.code, message: error.message });
    // 503 makes the OTLP exporter retry; ingest_batch is idempotent.
    return fail(503, "temporarily unavailable");
  }
  // After the response: never slows or fails the exporter.
  after(() =>
    maybeCheckBudgetAlerts(ws).catch((e) => console.error("budget alerts failed", { ws, message: (e as Error).message })),
  );
  // OTLP success response (ExportLogsServiceResponse).
  return NextResponse.json({});
}
