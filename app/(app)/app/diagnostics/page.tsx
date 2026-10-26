import Link from "next/link";
import { PageHeader } from "@/components/dashboard/page-header";
import { SeverityTag } from "@/components/dashboard/severity-tag";
import { btnGhost, card } from "@/components/dashboard/ui";
import { developerName, readCatalog, readDevelopers } from "@/lib/dashboard";
import { ensureFreshDiagnostics } from "@/lib/diagnostics";
import { readOpenFindings, renderFinding } from "@/lib/findings";
import { dateTime, usd } from "@/lib/format";
import { app } from "@/lib/i18n/app";
import { getLang } from "@/lib/i18n/lang";
import { cn } from "@/lib/utils";
import { currentWorkspace } from "@/lib/workspace";
import { dismissFinding } from "./actions";

const SEVERITIES = ["high", "medium", "low"] as const;

export default async function Diagnostics({ searchParams }: { searchParams: Promise<{ severity?: string }> }) {
  const lang = await getLang();
  const t = app[lang];
  const { severity } = await searchParams;
  const { supabase: db, workspace } = await currentWorkspace();
  await ensureFreshDiagnostics(workspace.id, workspace.diagnostics_ran_at);

  const [findings, catalog, devs, ranAt] = await Promise.all([
    readOpenFindings(db, workspace.id),
    readCatalog(db),
    readDevelopers(db, workspace.id),
    db.from("workspaces").select("diagnostics_ran_at").eq("id", workspace.id).single(),
  ]);
  const devMap = new Map(devs.map((d) => [d.id, developerName(d.email, t.unknownDev)]));
  const devName = (id: string | null) => (id ? (devMap.get(id) ?? t.unknownDev) : t.unknownDev);
  const shown = SEVERITIES.includes(severity as never) ? findings.filter((f) => f.severity === severity) : findings;
  const checkedAt = ranAt.data?.diagnostics_ran_at ? dateTime(ranAt.data.diagnostics_ran_at, lang) : null;

  return (
    <>
      <PageHeader
        title={t.navDiagnostics}
        right={checkedAt && <span className="text-[13px] text-ink-faint">{t.lastChecked.replace("{when}", checkedAt)}</span>}
      />
      <main className="flex flex-col gap-5 p-4 md:p-7">
        {/* Spec §2: v1 recommends and a human applies; v2 autonomy is shown, not offered. */}
        <div className={`${card} flex flex-wrap items-center justify-between gap-4 px-[18px] py-3.5`}>
          <span className="text-[13px] text-ink-muted">{t.autonomyLabel}</span>
          <div className="flex gap-2">
            <span className="rounded-full border border-brand-green bg-brand-green px-3.5 py-[7px] text-[13px] font-medium text-on-green">
              {t.autonomyRecommend}
            </span>
            <span title={t.autonomySoon} aria-disabled className="cursor-not-allowed rounded-full border border-line bg-surface-300 px-3.5 py-[7px] text-[13px] font-medium text-ink-faint">
              {t.autonomyAuto}
            </span>
          </div>
        </div>

        <nav className="flex flex-wrap gap-2.5" aria-label={t.navDiagnostics}>
          {([undefined, ...SEVERITIES] as const).map((s) => {
            const active = (severity ?? undefined) === s || (!SEVERITIES.includes(severity as never) && !s);
            const label = s ? { high: t.sevHigh, medium: t.sevMedium, low: t.sevLow }[s] : t.sevAll;
            const count = s ? findings.filter((f) => f.severity === s).length : findings.length;
            return (
              <Link
                key={s ?? "all"}
                href={s ? `/app/diagnostics?severity=${s}` : "/app/diagnostics"}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-full border px-3.5 py-[7px] text-[13px] font-medium",
                  active ? "border-brand-green bg-brand-green text-on-green" : "border-line bg-surface-300 text-ink-muted hover:text-ink",
                )}
              >
                {label} <span className="font-mono">{count}</span>
              </Link>
            );
          })}
        </nav>

        {shown.length === 0 ? (
          <p className="m-0 text-sm text-ink-muted">
            {checkedAt ? t.diagEmpty.replace("{when}", checkedAt) : t.diagNeverRun}
          </p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {shown.map((f) => {
              const copy = renderFinding(f, t, { devName, catalog, lang });
              return (
                <li key={f.id} className={`${card} flex flex-col gap-3 p-[18px] sm:flex-row sm:items-start sm:gap-3.5`}>
                  <SeverityTag severity={f.severity} t={t} />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-ink">{copy.title}</div>
                    <div className="mt-1 text-[13px] text-ink-muted">{copy.sub}</div>
                    <div className="mt-1.5 text-xs text-ink-faint">{copy.fix}</div>
                    {f.est_weekly_savings_usd != null && (
                      <div className="mt-2 font-mono text-xs font-semibold text-brand-green">
                        {t.estPerWeek.replace("{amount}", usd(Number(f.est_weekly_savings_usd)))}
                      </div>
                    )}
                  </div>
                  <form action={dismissFinding.bind(null, f.id)} className="shrink-0">
                    <button className={btnGhost}>{t.dismiss}</button>
                  </form>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </>
  );
}
