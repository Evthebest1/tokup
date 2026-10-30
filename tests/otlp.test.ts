import { expect, test } from "vitest";
import { parseLogs, parseOtlpJson, type OtlpLogsPayload } from "@/lib/ingest/otlp";
import { readFileSync } from "node:fs";
import fixture from "./fixtures/otlp-logs.json";

// Fixture: a real Claude Code 2.1.287 export (one prompt, one Bash call), redacted.
test("parses a real Claude Code export", () => {
  const { sessions, requests, tools } = parseLogs(fixture as OtlpLogsPayload);

  expect(sessions).toHaveLength(1);
  expect(sessions[0]).toMatchObject({
    id: "02c2ab96-8303-407a-80be-b93f50b88361",
    identity: "dev@example.com",
    project: "capture-test",
    terminalType: "clangarm64",
  });
  expect(sessions[0].firstTs < sessions[0].lastTs).toBe(true);

  expect(requests).toHaveLength(3);
  expect(requests[1]).toEqual({
    id: "req_011CgQwyWng6B7zLrwGzere6",
    sessionId: "02c2ab96-8303-407a-80be-b93f50b88361",
    ts: "2026-10-26T13:44:30.797Z",
    model: "claude-haiku-4-5-20251001",
    speed: "normal",
    input: 10,
    output: 496,
    cacheRead: 25140,
    cacheCreation: 27214,
    vendorCostUsd: 0.059432,
    durationMs: 10128,
  });

  expect(tools).toEqual([
    { sessionId: "02c2ab96-8303-407a-80be-b93f50b88361", ts: "2026-10-26T13:44:32.385Z", toolName: "Bash", success: true },
  ]);
});

test("identity falls back to enduser.id, then anonymous user.id; junk is skipped", () => {
  const kv = (key: string, v: string) => ({ key, value: { stringValue: v } });
  const payload: OtlpLogsPayload = {
    resourceLogs: [
      {
        resource: { attributes: [kv("enduser.id", "jdoe@corp.test")] },
        scopeLogs: [
          {
            logRecords: [
              { attributes: [kv("session.id", "s1"), kv("event.name", "user_prompt"), kv("event.timestamp", "2026-10-26T10:00:00Z")] },
              { attributes: [kv("event.name", "api_request")] }, // no session → skipped
              { attributes: [kv("session.id", "s1"), kv("event.name", "api_request"), kv("event.timestamp", "not-a-date")] },
            ],
          },
        ],
      },
      {
        scopeLogs: [
          { logRecords: [{ timeUnixNano: "1793022256248000000", attributes: [kv("session.id", "s2"), kv("user.id", "abc")] }] },
        ],
      },
    ],
  };
  const { sessions, requests } = parseLogs(payload);
  expect(sessions.map((s) => [s.id, s.identity])).toEqual([
    ["s1", "jdoe@corp.test"],
    ["s2", "anon:abc"],
  ]);
  expect(sessions[1].firstTs).toBe("2026-10-26T13:44:16.248Z");
  expect(requests).toHaveLength(0);
});

// Fixture: a real Codex 0.165 `codex exec` export (captured 2026-10-30), redacted,
// with marker strings planted in the fields Tokup must never keep.
const codexRaw = readFileSync(new URL("./fixtures/codex-otlp-logs.json", import.meta.url), "utf8");

test("drops tool arguments, tool output, prompts and log bodies while parsing", () => {
  expect(codexRaw).toContain("FIXTURE_SECRET");
  const parsed = parseOtlpJson(codexRaw);
  expect(JSON.stringify(parsed)).not.toContain("FIXTURE_SECRET");
  const keys = new Set(
    parsed.resourceLogs!.flatMap((rl) => [
      ...(rl.resource?.attributes ?? []),
      ...rl.scopeLogs!.flatMap((sl) => sl.logRecords!.flatMap((r) => r.attributes ?? [])),
    ]).map((kv) => kv.key),
  );
  for (const k of ["arguments", "output", "prompt", "user.account_id", "host.name"]) expect(keys.has(k)).toBe(false);
});

test("parses a real Codex export: one session, per-response tokens with cached split out", () => {
  const { sessions, requests, tools } = parseLogs(parseOtlpJson(codexRaw));
  expect(sessions).toEqual([
    expect.objectContaining({ id: "01a18c60-81c2-70c3-9a2d-8eedc1cbe2c6", tool: "codex", identity: "dev@example.com", project: null }),
  ]);
  // Two real responses plus Codex's 2-token warm-up.
  expect(requests).toHaveLength(3);
  expect(requests[1]).toEqual({
    id: "codex:01a18c60-81c2-70c3-9a2d-8eedc1cbe2c6:2026-10-30T10:35:00.642Z",
    sessionId: "01a18c60-81c2-70c3-9a2d-8eedc1cbe2c6",
    ts: "2026-10-30T10:35:00.642Z",
    model: "gpt-6-luna",
    speed: null,
    input: 15_231 - 12_160,
    output: 45,
    cacheRead: 12_160,
    cacheCreation: 0,
    vendorCostUsd: null,
    durationMs: null,
  });
  const sid = "01a18c60-81c2-70c3-9a2d-8eedc1cbe2c6";
  expect(tools).toEqual([
    { sessionId: sid, ts: "2026-10-30T10:35:02.250Z", toolName: "exec_command", success: true },
    { sessionId: sid, ts: "2026-10-30T10:35:02.331Z", toolName: "exec", success: true },
  ]);
});

test("Claude Code exports still parse through the allowlist unchanged", () => {
  expect(parseLogs(parseOtlpJson(JSON.stringify(fixture)))).toEqual(parseLogs(fixture as OtlpLogsPayload));
});
