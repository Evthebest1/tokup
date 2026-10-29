import { headers } from "next/headers";
import { PageHeader } from "@/components/dashboard/page-header";
import { btnGhost, card } from "@/components/dashboard/ui";
import { readConnection } from "@/lib/dashboard";
import { dateTime } from "@/lib/format";
import { app } from "@/lib/i18n/app";
import { getLang } from "@/lib/i18n/lang";
import { serviceClient } from "@/lib/supabase/service";
import { currentWorkspace } from "@/lib/workspace";
import { ConnectClaudeCode } from "./connect-claude-code";
import { DeleteAccount } from "./delete-account";
import { WorkspaceForm } from "./workspace-form";

export default async function Settings() {
  const lang = await getLang();
  const t = app[lang];
  const { supabase: db, user, workspace } = await currentWorkspace();

  const h = await headers();
  const endpoint = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}/api/ingest/otlp`;

  const [connection, activeToken] = await Promise.all([
    readConnection(db, workspace.id),
    // ingest_tokens isn't readable by clients; the workspace id above comes from
    // the caller's own session, so this only ever reads their token's metadata.
    serviceClient()
      .from("ingest_tokens")
      .select("created_at")
      .eq("workspace_id", workspace.id)
      .is("revoked_at", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  const connected = connection?.status === "connected";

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
          {connection?.last_event_at && (
            <p className="m-0 mb-4 text-xs text-ink-faint">{t.lastEvent.replace("{when}", dateTime(connection.last_event_at, lang))}</p>
          )}
          <div className="mt-4">
            <ConnectClaudeCode
              t={t}
              endpoint={endpoint}
              activeSince={activeToken.data ? dateTime(activeToken.data.created_at, lang) : null}
            />
          </div>
        </section>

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
