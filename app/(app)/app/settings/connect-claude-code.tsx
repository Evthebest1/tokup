"use client";

import { useState, useTransition } from "react";
import { Callout } from "@/components/dashboard/callout";
import { CodeBlock } from "@/components/dashboard/code-block";
import { btnGhost, btnPrimary } from "@/components/dashboard/ui";
import type { AppCopy } from "@/lib/i18n/app";
import { createIngestToken, revokeIngestToken } from "./actions";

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

export type TokenRow = { id: string; label: string; created: string; lastUsed: string | null };

export function ConnectClaudeCode({ t, endpoint, tokens }: { t: AppCopy; endpoint: string; tokens: TokenRow[] }) {
  // The token just created: shown once, and filled into both snippets below.
  const [fresh, setFresh] = useState<{ id: string; token: string; label: string } | null>(null);
  const [error, setError] = useState<"name" | "failed" | null>(null);
  const [pending, start] = useTransition();
  const token = fresh?.token ?? null;

  const create = (fd: FormData) =>
    start(async () => {
      const res = await createIngestToken(fd);
      if ("token" in res) {
        setFresh({ id: res.id, token: res.token, label: String(fd.get("label")).trim() });
        setError(null);
      } else setError(res.error);
    });

  const revoke = (row: TokenRow) => {
    if (!window.confirm(t.revokeConfirm.replace("{name}", row.label))) return;
    start(async () => {
      if (!(await revokeIngestToken(row.id)).ok) return setError("failed");
      // A revoked token must not stay on screen or in the snippets.
      if (fresh?.id === row.id) setFresh(null);
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-md bg-surface-300 p-4">
        <div className="text-sm font-semibold text-ink">{t.tokenTitle}</div>
        <p className="m-0 text-[13px] text-ink-muted">{t.tokenSub}</p>

        {tokens.length === 0 ? (
          <p className="m-0 text-[13px] text-ink-faint">{t.tokenNone}</p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {tokens.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-line bg-surface-200 px-3 py-2">
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-semibold text-ink">{row.label}</div>
                  <div className="text-xs text-ink-faint">
                    {t.tokenCreated.replace("{when}", row.created)} ·{" "}
                    {row.lastUsed ? t.tokenLastUsed.replace("{when}", row.lastUsed) : t.tokenNeverUsed}
                  </div>
                </div>
                <button type="button" onClick={() => revoke(row)} disabled={pending} className={btnGhost}>
                  {t.revokeToken}
                </button>
              </li>
            ))}
          </ul>
        )}

        {fresh && (
          <div className="flex flex-col gap-2">
            <div className="text-[13px] text-ink">{t.tokenNew.replace("{name}", fresh.label)}</div>
            <code className="block overflow-x-auto rounded-sm border border-line bg-surface-200 px-3 py-2 font-mono text-[13px] text-ink">
              {fresh.token}
            </code>
            <p className="m-0 text-xs font-semibold text-ink">{t.tokenShownOnce}</p>
          </div>
        )}

        <form action={create} className="flex flex-wrap items-end gap-3">
          <label className="flex min-w-[220px] flex-1 flex-col gap-1.5">
            <span className="text-xs font-semibold text-ink">{t.tokenName}</span>
            <input
              name="label"
              required
              maxLength={60}
              placeholder={t.tokenNamePlaceholder}
              className="rounded-[8px] border border-line bg-surface-200 px-3 py-2 text-[13px] text-ink"
            />
          </label>
          <button type="submit" disabled={pending} className={tokens.length ? btnGhost : btnPrimary}>
            {t.createToken}
          </button>
        </form>
        <p className="m-0 text-xs text-ink-faint">{t.tokenIndependent}</p>
        {error && <span role="alert" className="text-xs text-signal-red">{error === "name" ? t.tokenNameError : t.errSave}</span>}
      </div>

      <div className="flex flex-col gap-2">
        <p className="m-0 text-[13px] text-ink">{t.setupStep1}</p>
        <CodeBlock code={snippet(endpoint, token ?? TOKEN_PLACEHOLDER)} copy={t.copy} copied={t.copied} />
        <p className="m-0 text-xs text-ink-faint">{t.setupStep1Admin}</p>
        <p className="m-0 text-[13px] text-ink">{t.setupStep2}</p>
        <p className="m-0 text-[13px] text-ink">{t.setupStep3}</p>
        <Callout lead={t.alreadyOpenClaudeLead} body={t.alreadyOpenClaude} />
      </div>

      <div className="flex flex-col gap-2 border-t border-line pt-4">
        <div className="text-sm font-semibold text-ink">{t.codexTitle}</div>
        <p className="m-0 text-[13px] text-ink">{t.codexStep1}</p>
        <CodeBlock code={codexSnippet(endpoint, token ?? TOKEN_PLACEHOLDER)} copy={t.copy} copied={t.copied} />
        <p className="m-0 text-xs text-ink-faint">{t.codexNote}</p>
        <p className="m-0 text-[13px] text-ink">{t.codexStep2}</p>
        <Callout lead={t.alreadyOpenCodexLead} body={t.alreadyOpenCodex} />
      </div>
    </div>
  );
}
