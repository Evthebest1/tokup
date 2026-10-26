// Parses OTLP/HTTP JSON log exports from Claude Code (sent to Tokup's hosted
// ingestion endpoint) into the rows Tokup stores. Pure: no I/O.
// Shape verified against real Claude Code 2.1.287 exports (tests/fixtures).

type AnyValue = {
  stringValue?: string;
  intValue?: string | number;
  doubleValue?: number;
  boolValue?: boolean;
};
type KeyValue = { key: string; value?: AnyValue };
type LogRecord = { timeUnixNano?: string; attributes?: KeyValue[] };
export type OtlpLogsPayload = {
  resourceLogs?: {
    resource?: { attributes?: KeyValue[] };
    scopeLogs?: { logRecords?: LogRecord[] }[];
  }[];
};

export type ParsedSession = {
  id: string;
  identity: string | null; // email, enduser.id, or anon:<user.id>
  project: string | null;
  terminalType: string | null;
  firstTs: string;
  lastTs: string;
};
export type ParsedRequest = {
  id: string;
  sessionId: string;
  ts: string;
  model: string;
  speed: string | null;
  input: number;
  output: number;
  cacheRead: number;
  cacheCreation: number;
  vendorCostUsd: number | null;
  durationMs: number | null;
};
export type ParsedTool = { sessionId: string; ts: string; toolName: string; success: boolean | null };
export type ParsedBatch = { sessions: ParsedSession[]; requests: ParsedRequest[]; tools: ParsedTool[] };

// Resource attribute admins set via OTEL_RESOURCE_ATTRIBUTES to tag a project.
export const PROJECT_ATTR = "tokup.project";

const raw = (v?: AnyValue) => v?.stringValue ?? v?.intValue ?? v?.doubleValue ?? v?.boolValue;
const str = (v?: AnyValue) => {
  const r = raw(v);
  return r == null || r === "" ? null : String(r);
};
const num = (v?: AnyValue) => {
  const n = Number(raw(v));
  return Number.isFinite(n) ? n : null;
};

export function parseLogs(payload: OtlpLogsPayload): ParsedBatch {
  const sessions = new Map<string, ParsedSession>();
  const requests: ParsedRequest[] = [];
  const tools: ParsedTool[] = [];

  for (const rl of payload.resourceLogs ?? []) {
    const resource = new Map((rl.resource?.attributes ?? []).map((kv) => [kv.key, kv.value]));
    for (const sl of rl.scopeLogs ?? []) {
      for (const rec of sl.logRecords ?? []) {
        // Record attributes win over resource attributes (Claude Code copies both).
        const a = new Map(resource);
        for (const kv of rec.attributes ?? []) a.set(kv.key, kv.value);

        const sessionId = str(a.get("session.id"));
        if (!sessionId) continue;
        const ts =
          str(a.get("event.timestamp")) ??
          (rec.timeUnixNano ? new Date(Number(BigInt(rec.timeUnixNano) / BigInt(1_000_000))).toISOString() : null);
        if (!ts || Number.isNaN(Date.parse(ts))) continue;

        const userId = str(a.get("user.id"));
        const identity = str(a.get("user.email")) ?? str(a.get("enduser.id")) ?? (userId ? `anon:${userId}` : null);
        const s = sessions.get(sessionId);
        if (!s) {
          sessions.set(sessionId, {
            id: sessionId,
            identity,
            project: str(a.get(PROJECT_ATTR)),
            terminalType: str(a.get("terminal.type")),
            firstTs: ts,
            lastTs: ts,
          });
        } else {
          if (ts < s.firstTs) s.firstTs = ts;
          if (ts > s.lastTs) s.lastTs = ts;
          s.identity ??= identity;
        }

        const event = str(a.get("event.name"))?.replace(/^claude_code\./, "");
        if (event === "api_request") {
          const model = str(a.get("model"));
          if (!model) continue;
          requests.push({
            id: str(a.get("request_id")) ?? `${sessionId}:${str(a.get("event.sequence")) ?? ts}`,
            sessionId,
            ts,
            model,
            speed: str(a.get("speed")),
            input: num(a.get("input_tokens")) ?? 0,
            output: num(a.get("output_tokens")) ?? 0,
            cacheRead: num(a.get("cache_read_tokens")) ?? 0,
            cacheCreation: num(a.get("cache_creation_tokens")) ?? 0,
            vendorCostUsd: num(a.get("cost_usd")),
            durationMs: num(a.get("duration_ms")),
          });
        } else if (event === "tool_result") {
          const toolName = str(a.get("tool_name"));
          if (!toolName) continue;
          const ok = str(a.get("success"));
          tools.push({ sessionId, ts, toolName, success: ok == null ? null : ok === "true" });
        }
      }
    }
  }
  return { sessions: [...sessions.values()], requests, tools };
}
