"use client";

import { useState, useTransition } from "react";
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
    </div>
  );
}

function CodeBlock({ code, copy, copied }: { code: string; copy: string; copied: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="relative">
      <pre className="m-0 overflow-x-auto rounded-md border border-line bg-surface-100 p-4 pr-20 font-mono text-xs leading-relaxed text-ink">
        {code}
      </pre>
      <button
        type="button"
        onClick={() => navigator.clipboard.writeText(code).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); })}
        className="absolute top-2 right-2 rounded-sm border border-line bg-surface-200 px-2.5 py-1 text-xs font-semibold text-ink-muted hover:text-ink"
      >
        {done ? copied : copy}
      </button>
    </div>
  );
}
