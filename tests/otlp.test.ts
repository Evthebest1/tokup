import { expect, test } from "vitest";
import { parseLogs, type OtlpLogsPayload } from "@/lib/ingest/otlp";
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
