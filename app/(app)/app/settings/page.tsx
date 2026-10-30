import { headers } from "next/headers";
import { PageHeader } from "@/components/dashboard/page-header";
import { btnGhost, card } from "@/components/dashboard/ui";
import { readConnection } from "@/lib/dashboard";
import { dateTime } from "@/lib/format";
import { app } from "@/lib/i18n/app";
import { getLang } from "@/lib/i18n/lang";
import { serviceClient } from "@/lib/supabase/service";
import { isTestMode } from "@/lib/stripe";
import { currentWorkspace } from "@/lib/workspace";
import { BillingCard, type BillingState } from "./billing-card";
import { ConnectClaudeCode } from "./connect-claude-code";
import { DeleteAccount } from "./delete-account";
import { WorkspaceForm } from "./workspace-form";

export default async function Settings({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const lang = await getLang();
  const t = app[lang];
  const { supabase: db, user, workspace } = await currentWorkspace();

  const h = await headers();
  const endpoint = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}/api/ingest/otlp`;

  const [connection, tools, tokens, billing] = await Promise.all([
    readConnection(db, workspace.id),
    db.from("integrations").select("kind, last_event_at").eq("workspace_id", workspace.id),
    // ingest_tokens isn't readable by clients; the workspace id above comes from
    // the caller's own session, so this only ever reads their tokens' metadata.
    serviceClient()
      .from("ingest_tokens")
      .select("id, label, created_at, last_used_at")
      .eq("workspace_id", workspace.id)
      .is("revoked_at", null)
      .order("created_at"),
    db
      .from("workspaces")
      .select("plan, billing_interval, seats, subscription_status, current_period_end, cancel_at_period_end, payment_failed_at")
      .eq("id", workspace.id)
      .single(),
  ]);
  const preselect = sp.subscribe === "individual_monthly" || sp.subscribe === "individual_annual" ? sp.subscribe : null;
  const result = sp.billing === "success" || sp.billing === "canceled" ? sp.billing : null;
  const connected = connection?.status === "connected";
  const lastEventOf = (kind: string) => tools.data?.find((i) => i.kind === kind)?.last_event_at ?? null;
  const toolStatus = [
    { name: "Claude Code", at: lastEventOf("claude_code_otel") },
    { name: "Codex CLI", at: lastEventOf("codex_otel") },
  ];

  return (
    <>
      <PageHeader title={t.navSettings} />
      <main className="flex max-w-[800px] flex-col gap-5 p-4 md:p-7">
        <section className={`${card} p-6`}>
          <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
            <h2 className="m-0 text-[15px] font-semibold text-ink">{t.settingsIntegrations}</h2>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                connected ? "bg-brand-green text-on-green" : "bg-surface-300 text-ink-muted"
              }`}
            >
              {connected ? t.statusConnected : t.statusWaiting}
            </span>
          </div>
          <p className="m-0 mb-1 text-[13px] text-ink-muted">{t.settingsIntegrationsSub}</p>
          <ul className="m-0 mb-4 flex list-none flex-col gap-0.5 p-0 text-xs text-ink-faint">
            {toolStatus.map((s) => (
              <li key={s.name}>
                <span className="text-ink-muted">{s.name}</span> ·{" "}
                {s.at ? t.lastEvent.replace("{when}", dateTime(s.at, lang)) : t.noEventsYet}
              </li>
            ))}
          </ul>
          <div className="mt-4">
            <ConnectClaudeCode
              t={t}
              endpoint={endpoint}
              tokens={(tokens.data ?? []).map((k) => ({
                id: k.id,
                label: k.label,
                created: dateTime(k.created_at, lang),
                lastUsed: k.last_used_at ? dateTime(k.last_used_at, lang) : null,
              }))}
            />
          </div>
        </section>

        {billing.data && (
          <BillingCard t={t} lang={lang} b={billing.data as BillingState} testMode={isTestMode()} preselect={preselect} result={result} />
        )}

        <section className={`${card} p-6`}>
          <h2 className="m-0 mb-4 text-[15px] font-semibold text-ink">{t.workspaceTitle}</h2>
          <WorkspaceForm t={t} name={workspace.name} billingMode={workspace.billing_mode} aggregateOptOut={workspace.aggregate_opt_out} />
          <p className="m-0 mt-5 border-t border-line pt-4 text-xs text-ink-faint">
            {t.profileEmail} <span className="text-ink">{user.email}</span>
          </p>
        </section>

        <section className={`${card} p-6`}>
          <h2 className="m-0 mb-1 text-[15px] font-semibold text-ink">{t.exportTitle}</h2>
          <p className="m-0 mb-4 text-[13px] text-ink-muted">{t.exportSub}</p>
          {/* Plain link, not next/link: it's a file download from a route handler. */}
          <a href="/app/settings/export" download className={btnGhost}>{t.exportButton}</a>
        </section>

        {user.email && (
          <section className={`${card} border-signal-red/40 p-6`}>
            <h2 className="m-0 mb-1 text-[15px] font-semibold text-ink">{t.deleteSectionTitle}</h2>
            <DeleteAccount t={t} email={user.email} />
          </section>
        )}
      </main>
    </>
  );
}
