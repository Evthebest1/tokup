// Parses OTLP/HTTP JSON log exports from Claude Code and Codex CLI (sent to
// Tokup's hosted ingestion endpoint) into the rows Tokup stores. Pure: no I/O.
// Shapes verified against real exports (tests/fixtures): Claude Code 2.1.287,
// Codex 0.165 (captured 2026-10-30).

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

export type Tool = "claude_code" | "codex";
export type ParsedSession = {
  id: string;
  tool: Tool;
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

// The only attributes Tokup ever reads. Everything else is dropped while the
// body is parsed, so it never exists in memory as a parsed object, reaches a
// log line or an error message. This matters: Codex always exports each tool
// call's full command/code ("arguments") and, unless capped, its output.
const KEEP = new Set([
  "session.id", "conversation.id", "event.name", "event.kind", "event.timestamp", "event.sequence",
  "user.id", "user.email", "enduser.id", "terminal.type", PROJECT_ATTR,
  "model", "request_id", "speed", "cost_usd", "duration_ms",
  "input_tokens", "output_tokens", "cache_read_tokens", "cache_creation_tokens",
  "input_token_count", "output_token_count", "cached_token_count", "cache_write_token_count",
  "tool_name", "success",
]);

// JSON.parse with the allowlist applied as a reviver (children are revived
// before parents): attribute lists keep only KEEP keys, and free-text log
// bodies are removed.
export function parseOtlpJson(text: string): OtlpLogsPayload {
  return JSON.parse(text, (key, value) => {
    if (key === "body") return undefined;
    if (key === "attributes" && Array.isArray(value)) return value.filter((kv: KeyValue) => kv && KEEP.has(kv.key));
    return value;
  });
}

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

        const event = str(a.get("event.name"));
        const tool: Tool = event?.startsWith("codex.") ? "codex" : "claude_code";
        // Codex has no session.id; conversation.id is its session.
        const sessionId = str(a.get(tool === "codex" ? "conversation.id" : "session.id"));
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
            tool,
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

        if (tool === "codex") {
          parseCodex(event, a, sessionId, ts, requests, tools);
          continue;
        }
        const name = event?.replace(/^claude_code\./, "");
        if (name === "api_request") {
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
        } else if (name === "tool_result") {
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

// Codex: one codex.sse_event (kind response.completed) per model response.
// OpenAI counts cached tokens inside input and reasoning inside output, so
// input is reduced to the uncached part; output is billed whole. No request
// id exists, so the id is conversation + event timestamp (stable on retries).
function parseCodex(
  event: string | null,
  a: Map<string, AnyValue | undefined>,
  sessionId: string,
  ts: string,
  requests: ParsedRequest[],
  tools: ParsedTool[],
) {
  if (event === "codex.sse_event" && str(a.get("event.kind")) === "response.completed") {
    const model = str(a.get("model"));
    if (!model) return;
    const input = num(a.get("input_token_count")) ?? 0;
    const cached = num(a.get("cached_token_count")) ?? 0;
    requests.push({
      id: `codex:${sessionId}:${ts}`,
      sessionId,
      ts,
      model,
      speed: null,
      input: Math.max(0, input - cached),
      output: num(a.get("output_token_count")) ?? 0,
      cacheRead: cached,
      cacheCreation: num(a.get("cache_write_token_count")) ?? 0,
      vendorCostUsd: null,
      durationMs: null,
    });
  } else if (event === "codex.tool_result") {
    const toolName = str(a.get("tool_name"));
    if (!toolName) return;
    const ok = str(a.get("success"));
    tools.push({ sessionId, ts, toolName, success: ok == null ? null : ok === "true" });
  }
}
