"use client";

import { useState, useTransition } from "react";
import { CodeBlock } from "@/components/dashboard/code-block";
import { btnGhost, btnPrimary } from "@/components/dashboard/ui";
import type { AppCopy } from "@/lib/i18n/app";
import { generateIngestToken } from "./actions";

const TOKEN_PLACEHOLDER = "<your-ingestion-token>";

// The env block Claude Code needs. Metrics are off: v1 reads per-request log
// events only, which already carry tokens and cost.
function snippet(endpoint: string, token: string) {
  return JSON.stringify(
    {
      env: {
        CLAUDE_CODE_ENABLE_TELEMETRY: "1",
        OTEL_LOGS_EXPORTER: "otlp",
        OTEL_METRICS_EXPORTER: "none",
        OTEL_EXPORTER_OTLP_PROTOCOL: "http/json",
        OTEL_EXPORTER_OTLP_ENDPOINT: endpoint,
        OTEL_EXPORTER_OTLP_HEADERS: `Authorization=Bearer ${token}`,
        OTEL_RESOURCE_ATTRIBUTES: "tokup.project=my-project",
      },
    },
    null,
    2,
  );
}

// Codex reads [otel] from ~/.codex/config.toml and wants the full logs URL.
// max_bytes = 0 keeps command output out of the export; Codex has no switch for
// the commands themselves, which the ingestion endpoint drops on parse.
function codexSnippet(endpoint: string, token: string) {
  return `[otel]
tool_result = { max_bytes = 0 }

[otel.exporter.otlp-http]
endpoint = "${endpoint}/v1/logs"
protocol = "json"
headers = { Authorization = "Bearer ${token}" }`;
}

export function ConnectClaudeCode({ t, endpoint, activeSince }: { t: AppCopy; endpoint: string; activeSince: string | null }) {
  const [token, setToken] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();

  const generate = () => {
    if (activeSince && !token && !window.confirm(t.regenerateWarn)) return;
    start(async () => {
      const res = await generateIngestToken();
      if ("token" in res) {
        setToken(res.token);
        setFailed(false);
      } else setFailed(true);
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 rounded-md bg-surface-300 p-4">
        <div className="text-sm font-semibold text-ink">{t.tokenTitle}</div>
        <p className="m-0 text-[13px] text-ink-muted">{t.tokenSub}</p>
        {token ? (
          <>
            <code className="block overflow-x-auto rounded-sm border border-line bg-surface-200 px-3 py-2 font-mono text-[13px] text-ink">
              {token}
            </code>
            <p className="m-0 text-xs font-semibold text-ink">{t.tokenShownOnce}</p>
          </>
        ) : (
          <p className="m-0 text-[13px] text-ink-faint">{activeSince ? t.tokenActive.replace("{when}", activeSince) : t.tokenNone}</p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={generate} disabled={pending} className={activeSince || token ? btnGhost : btnPrimary}>
            {activeSince || token ? t.regenerateToken : t.generateToken}
          </button>
          {failed && <span role="alert" className="text-xs text-signal-red">{t.errSave}</span>}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <p className="m-0 text-[13px] text-ink">{t.setupStep1}</p>
        <CodeBlock code={snippet(endpoint, token ?? TOKEN_PLACEHOLDER)} copy={t.copy} copied={t.copied} />
        <p className="m-0 text-xs text-ink-faint">{t.setupStep1Admin}</p>
        <p className="m-0 text-[13px] text-ink">{t.setupStep2}</p>
        <p className="m-0 text-[13px] text-ink">{t.setupStep3}</p>
      </div>

      <div className="flex flex-col gap-2 border-t border-line pt-4">
        <div className="text-sm font-semibold text-ink">{t.codexTitle}</div>
        <p className="m-0 text-[13px] text-ink">{t.codexStep1}</p>
        <CodeBlock code={codexSnippet(endpoint, token ?? TOKEN_PLACEHOLDER)} copy={t.copy} copied={t.copied} />
        <p className="m-0 text-xs text-ink-faint">{t.codexNote}</p>
        <p className="m-0 text-[13px] text-ink">{t.codexStep2}</p>
      </div>
    </div>
  );
}
