import Link from "next/link";
import { ForecastChart } from "@/components/dashboard/forecast-chart";
import { PageHeader } from "@/components/dashboard/page-header";
import { btnPrimary, card, cardTitle } from "@/components/dashboard/ui";
import { readBudgetViews, type BudgetView } from "@/lib/budgets";
import { developerName, readDevelopers } from "@/lib/dashboard";
import { ensureFreshDiagnostics } from "@/lib/diagnostics";
import { readOpenFindings } from "@/lib/findings";
import { compact, usd } from "@/lib/format";
import { app, type AppCopy } from "@/lib/i18n/app";
import { getLang } from "@/lib/i18n/lang";
import { cn } from "@/lib/utils";
import { currentWorkspace } from "@/lib/workspace";
import { BudgetForm } from "./budget-form";
import { DeleteBudgetButton } from "./delete-budget-button";

// Brand §7: green = on track, yellow = approaching / forecast over, orange = breached.
// Yellow and orange text is too faint on the light surface, so status text stays
// in ink; the bar, border and dot carry the color.
const STATUS = {
  ok: { bar: "bg-brand-green", text: "text-brand-green", border: "" },
  at_risk: { bar: "bg-brand-yellow", text: "text-ink", border: "" },
  over: { bar: "bg-brand-orange", text: "text-ink", border: "border-brand-orange" },
} as const;

export default async function Budgets({ searchParams }: { searchParams: Promise<{ b?: string }> }) {
  const lang = await getLang();
  const t = app[lang];
  const { b: selectedId } = await searchParams;
  const { supabase: db, workspace } = await currentWorkspace();
  await ensureFreshDiagnostics(workspace.id, workspace.diagnostics_ran_at);

  const [findings, devs, projectRows] = await Promise.all([
    readOpenFindings(db, workspace.id),
    readDevelopers(db, workspace.id),
    db.from("sessions").select("project").eq("workspace_id", workspace.id).limit(2000),
  ]);
  const views = await readBudgetViews(db, workspace.id, findings);

  const projects = [...new Set((projectRows.data ?? []).map((p) => p.project as string | null))].map((p) => ({
    value: p ?? "__none",
    label: p ?? t.noProject,
  }));
  const developers = devs.map((d) => ({ value: d.id, label: developerName(d.email, t.unknownDev) }));
  const scopeLabel = (v: BudgetView) =>
    v.budget.scope === "workspace"
      ? t.scopeWorkspace
      : v.budget.scope === "project"
        ? (projects.find((p) => p.value === v.budget.scope_value)?.label ?? v.budget.scope_value)
        : (developers.find((d) => d.value === v.budget.scope_value)?.label ?? t.unknownDev);
  const selected = views.find((v) => v.budget.id === selectedId) ?? views[0];

  return (
    <>
      <PageHeader title={t.navBudgets} />
      <main className="flex flex-col gap-5 p-4 md:p-7">
        <div className="flex justify-end">
          <BudgetForm t={t} projects={projects} developers={developers} summary={`+ ${t.newBudget}`} summaryClass={btnPrimary} />
        </div>

        {views.length === 0 ? (
          <p className="m-0 max-w-[640px] text-sm leading-relaxed text-ink-muted">{t.budgetsEmpty}</p>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 2xl:grid-cols-3">
              {views.map((v) => (
                <BudgetCard
                  key={v.budget.id}
                  v={v}
                  t={t}
                  scope={scopeLabel(v) ?? ""}
                  selected={v === selected}
                  form={<BudgetForm t={t} budget={v.budget} projects={projects} developers={developers} summary={t.editBudget} summaryClass="text-xs font-semibold text-brand-green hover:underline" />}
                />
              ))}
            </div>

            {selected && (
              <section className={`${card} p-5 md:p-6`}>
                <h2 className={`${cardTitle} mb-4`}>{t.twoForecasts.replace("{name}", selected.budget.name.toUpperCase())}</h2>
                <ForecastChart
                  data={selected.forecast.series}
                  cap={selected.cap}
                  metric={selected.metric}
                  labels={{ actual: t.seriesActual, asIs: t.seriesAsIs, ifFixed: t.seriesIfFixed, cap: t.seriesCap, title: t.twoForecasts.replace("{name}", selected.budget.name) }}
                />
              </section>
            )}
          </>
        )}
      </main>
    </>
  );
}

function BudgetCard({ v, t, scope, selected, form }: { v: BudgetView; t: AppCopy; scope: string; selected: boolean; form: React.ReactNode }) {
  const f = v.forecast;
  const s = STATUS[f.status];
  const fmt = (n: number) => (v.metric === "usd" ? usd(n) : `${compact(n)} ${t.tokensUnit}`);
  const statusText =
    f.status === "over" ? t.statusOver : f.status === "at_risk" ? t.statusAtRisk.replace("{pct}", Math.round(f.pctForecastOver * 100).toString()) : t.statusOk;
  return (
    <section className={cn(card, "flex flex-col gap-3 p-5 md:p-[22px]", s.border, selected && !s.border && "border-ink-faint")}>
      <div className="flex items-baseline justify-between gap-3">
        <Link href={`/app/budgets?b=${v.budget.id}`} className="min-w-0">
          <div className="truncate text-sm font-semibold text-ink hover:underline">{v.budget.name}</div>
          <div className="truncate text-xs text-ink-faint">{scope}</div>
        </Link>
        <div className="flex shrink-0 items-center gap-3">
          <DeleteBudgetButton id={v.budget.id} label={t.deleteBudget} confirmText={t.deleteBudgetConfirm} />
        </div>
      </div>
      <div className="font-mono text-xl font-semibold text-ink">
        {fmt(f.spent)} <span className="text-[13px] font-medium text-ink-faint">/ {fmt(v.cap)}</span>
      </div>
      <div
        className="h-2 overflow-hidden rounded-full bg-surface-300"
        role="progressbar"
        aria-valuenow={Math.round(f.pctUsed * 100)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={t.ofCap.replace("{cap}", fmt(v.cap))}
      >
        <div className={`h-full ${s.bar}`} style={{ width: `${Math.min(100, f.pctUsed * 100)}%` }} />
      </div>
      <div className="flex justify-between text-xs text-ink-faint">
        <span className={cn("inline-flex items-center gap-1.5 font-medium", s.text)}>
          <span aria-hidden className={`size-2 rounded-full ${s.bar}`} />
          {statusText}
        </span>
        <span>{t.dayOf.replace("{d}", String(v.window.dayOfMonth)).replace("{n}", String(v.window.daysInMonth))}</span>
      </div>
      <div className="flex flex-col gap-0.5 text-xs text-ink-muted">
        <span>{t.forecastAsIs.replace("{amount}", fmt(f.asIs))}</span>
        {v.metric === "usd" && f.ifFixed < f.asIs && (
          <span className="text-brand-green">{t.forecastIfFixed.replace("{amount}", fmt(f.ifFixed))}</span>
        )}
        {v.overCeiling > 0 && v.budget.session_cap_usd != null && (
          <span>{t.sessionsOverCeiling.replace("{n}", String(v.overCeiling)).replace("{cap}", usd(Number(v.budget.session_cap_usd)))}</span>
        )}
      </div>
      {form}
    </section>
  );
}
