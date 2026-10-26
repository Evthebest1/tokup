import Link from "next/link";
import { ArrowDown, ArrowUp } from "lucide-react";
import { BarChart } from "@/components/dashboard/bar-chart";
import { SeverityTag } from "@/components/dashboard/severity-tag";
import { ensureFreshDiagnostics } from "@/lib/diagnostics";
import { estimatedSavings } from "@/lib/apply";
import { readAppliedFixes, readOpenFindings, renderFinding } from "@/lib/findings";
import { PageHeader } from "@/components/dashboard/page-header";
import { btnPrimary, card, cardTitle, kpiLabel } from "@/components/dashboard/ui";
import { readBudgetViews } from "@/lib/budgets";
import { developerName, readCatalog, readConnection, readDaily, readDevelopers, readSessions } from "@/lib/dashboard";
import { compact, dateTime, usd } from "@/lib/format";
import { app } from "@/lib/i18n/app";
import { getLang } from "@/lib/i18n/lang";
import { modelLabel, monthWindow, pctChange, summarize } from "@/lib/usage";
import { currentWorkspace } from "@/lib/workspace";

export default async function Overview() {
  const lang = await getLang();
  const t = app[lang];
  const { supabase: db, workspace } = await currentWorkspace();
  const w = monthWindow(new Date());

  await ensureFreshDiagnostics(workspace.id, workspace.diagnostics_ran_at);
  const [catalog, rows, prevRows, top, devs, connection, findings] = await Promise.all([
    readCatalog(db),
    readDaily(db, workspace.id, w.start, w.end),
    readDaily(db, workspace.id, w.prevStart, w.prevSameSpanEnd),
    readSessions(db, workspace.id, w.start, { orderBy: "cost_usd", limit: 5 }),
    readDevelopers(db, workspace.id),
    readConnection(db, workspace.id),
    readOpenFindings(db, workspace.id, 20),
  ]);

  const header = <PageHeader title={t.navOverview} right={<span className="text-[13px] text-ink-faint">{t.thisMonth}</span>} />;

  if (rows.length === 0) {
    const waiting = connection?.status === "connected";
    return (
      <>
        {header}
        <main className="p-4 md:p-7">
          <div className={`${card} flex max-w-[640px] flex-col items-start gap-3 p-7`}>
            <span aria-hidden className="font-mono text-lg font-bold text-brand-green">&gt;_</span>
            <h2 className="m-0 text-lg font-semibold text-ink">{waiting ? t.waitingTitle : t.emptyTitle}</h2>
            <p className="m-0 text-sm leading-relaxed text-ink-muted">{waiting ? t.waitingSub : t.emptySub}</p>
            {!waiting && <Link href="/app/settings" className={`${btnPrimary} mt-2`}>{t.emptyCta}</Link>}
          </div>
        </main>
      </>
    );
  }

  // Budget tile: the workspace-wide budget if there is one, else the first budget.
  const [budgets, applied] = await Promise.all([readBudgetViews(db, workspace.id, findings), readAppliedFixes(db, workspace.id)]);
  const fixes = applied.map((f) => ({ ...f.action, est_weekly_savings_usd: f.est_weekly_savings_usd }));
  const saved = estimatedSavings(fixes, w.start, new Date());
  const verifiedFixes = fixes.filter((f) => f.verified_at).length;
  const budget = budgets.find((b) => b.budget.scope === "workspace") ?? budgets[0];

  const s = summarize(rows, catalog, w.daysInMonth);
  const prev = summarize(prevRows, catalog, w.daysInMonth);
  const change = pctChange(s.spend, prev.spend);
  const subscription = workspace.billing_mode === "subscription";
  const devName = new Map(devs.map((d) => [d.id, developerName(d.email, t.unknownDev)]));
  const maxModel = Math.max(...s.byModel.map((m) => m.cost), 0.0001);

  return (
    <>
      {header}
      <main className="flex flex-col gap-5 p-4 md:p-7">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Kpi label={subscription ? t.kpiSpendSub : t.kpiSpend} value={usd(s.spend)}>
            {change == null ? (
              <span className="text-ink-faint">{t.noPrevMonth}</span>
            ) : (
              // Spend going down is good news (green); up is neutral, not alarming.
              <span className={`inline-flex items-center gap-1 ${change <= 0 ? "text-brand-green" : "text-ink-muted"}`}>
                {change <= 0 ? <ArrowDown className="size-3" aria-hidden /> : <ArrowUp className="size-3" aria-hidden />}
                {Math.abs(change).toFixed(0)}% {t.vsLastMonth}
              </span>
            )}
          </Kpi>
          <Kpi label={t.kpiTokens} value={compact(s.tokens)}>
            <span className="text-ink-muted">Claude Code</span>
          </Kpi>
          {budget ? (
            <Kpi
              label={t.kpiBudget}
              value={`${Math.round(budget.forecast.pctUsed * 100)}%`}
              // Yellow/orange text fails contrast on the light surface; a status dot carries the color.
              dot={{ ok: "bg-brand-green", at_risk: "bg-brand-yellow", over: "bg-brand-orange" }[budget.forecast.status]}
            >
              <Link href={`/app/budgets?b=${budget.budget.id}`} className="text-ink-muted hover:underline">
                {t.ofCap.replace("{cap}", budget.metric === "usd" ? usd(budget.cap) : compact(budget.cap))} ·{" "}
                {t.dayOf.replace("{d}", String(w.dayOfMonth)).replace("{n}", String(w.daysInMonth))}
              </Link>
            </Kpi>
          ) : (
            <Kpi label={t.kpiBudget} value="—">
              <Link href="/app/budgets" className="font-semibold text-brand-green hover:underline">{t.setBudget} →</Link>
            </Kpi>
          )}
          <Kpi label={t.kpiSavedEst} value={usd(saved)} valueClass="text-brand-green">
            <span className="text-ink-muted">
              {verifiedFixes > 0 ? t.savedVerified.replace("{n}", String(verifiedFixes)) : t.savedNone}
            </span>
          </Kpi>
        </div>

        {(s.unpriced > 0 || subscription) && (
          <div className="flex flex-col gap-1 text-xs text-ink-faint">
            {subscription && <p className="m-0">{t.subscriptionNote}</p>}
            {s.unpriced > 0 && <p className="m-0">{t.unpricedNote.replace("{n}", String(s.unpriced))}</p>}
          </div>
        )}

        <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)]">
          <section className={`${card} p-5 md:p-6`}>
            <h2 className={`${cardTitle} mb-4`}>{t.spendOverTime}</h2>
            <BarChart
              label={t.spendOverTime}
              data={s.byDay.slice(0, w.dayOfMonth).map((d) => ({
                key: String(d.day),
                tick: String(d.day),
                value: d.cost,
                title: t.chartDay.replace("{d}", String(d.day)),
                detail: `${compact(d.tokens)} tokens`,
              }))}
            />
          </section>

          <section className={`${card} p-5`}>
            <h2 className={`${cardTitle} mb-4`}>{t.spendByModel}</h2>
            <ul className="m-0 flex list-none flex-col gap-3 p-0">
              {s.byModel.map((m) => (
                <li key={m.model} className="flex items-center gap-3">
                  <span className="w-32 shrink-0 truncate text-[13px] text-ink" title={m.label}>{m.label}</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-300">
                    <span className="block h-full rounded-full bg-ink-muted" style={{ width: `${(m.cost / maxModel) * 100}%` }} />
                  </span>
                  <span className="w-16 shrink-0 text-right font-mono text-xs text-ink-muted">{usd(m.cost)}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        {findings.length > 0 && (
          <section className={`${card} p-5 md:p-6`}>
            <div className="mb-3.5 flex items-baseline justify-between gap-3">
              <h2 className={cardTitle}>{t.openDiagnostics}</h2>
              <Link href="/app/diagnostics" className="text-xs font-semibold text-brand-green hover:underline">{t.viewAll} →</Link>
            </div>
            <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
              {findings.slice(0, 3).map((f) => {
                const copy = renderFinding(f, t, {
                  devName: (id) => (id ? (devName.get(id) ?? t.unknownDev) : t.unknownDev),
                  catalog,
                  lang,
                });
                return (
                  <li key={f.id} className="flex items-start gap-3 rounded-md bg-surface-300 p-3">
                    <SeverityTag severity={f.severity} t={t} />
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-semibold text-ink">{copy.title}</div>
                      <div className="mt-0.5 text-xs text-ink-muted">{copy.sub}</div>
                    </div>
                    {f.est_weekly_savings_usd != null && (
                      <span className="shrink-0 font-mono text-xs font-semibold text-brand-green">
                        {t.estPerWeek.replace("{amount}", usd(Number(f.est_weekly_savings_usd)))}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <section className={`${card} p-5`}>
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className={cardTitle}>{t.topSessions}</h2>
            <Link href="/app/usage" className="text-xs font-semibold text-brand-green hover:underline">{t.viewAllUsage} →</Link>
          </div>
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {top.map((x) => (
              <li key={x.id} className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-medium text-ink">
                    {x.project ?? t.noProject} · {dateTime(x.started_at, lang)}
                  </div>
                  <div className="truncate text-[11px] text-ink-faint">
                    {x.primary_model ? modelLabel(x.primary_model, catalog) : "—"} · {devName.get(x.developer_id ?? "") ?? t.unknownDev}
                  </div>
                </div>
                <span className="shrink-0 font-mono text-[13px] font-semibold text-ink">{usd(x.cost_usd)}</span>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </>
  );
}

function Kpi({
  label, value, valueClass = "text-ink", dot, children,
}: { label: string; value: string; valueClass?: string; dot?: string; children: React.ReactNode }) {
  return (
    <div className={`${card} px-5 py-[18px]`}>
      <div className={`${kpiLabel} mb-1.5`}>{label}</div>
      <div className={`flex items-center gap-2 font-mono text-[22px] font-semibold ${valueClass}`}>
        {dot && <span aria-hidden className={`size-2.5 rounded-full ${dot}`} />}
        {value}
      </div>
      <div className="mt-1 text-xs">{children}</div>
    </div>
  );
}
