import { BarChart } from "@/components/dashboard/bar-chart";
import { FilterBar } from "@/components/dashboard/filter-bar";
import { PageHeader } from "@/components/dashboard/page-header";
import { card, cardTitle, td, th } from "@/components/dashboard/ui";
import { normalizeModelId } from "@/lib/catalog";
import { developerName, readCatalog, readDaily, readDevelopers, readSessions, type SessionRow } from "@/lib/dashboard";
import { compact, dateTime, usd } from "@/lib/format";
import { app } from "@/lib/i18n/app";
import { getLang } from "@/lib/i18n/lang";
import { modelLabel, monthWindow, summarize } from "@/lib/usage";
import { currentWorkspace } from "@/lib/workspace";

const TABLE_LIMIT = 50;
const CHART_SESSIONS = 12;

const tokensOf = (s: SessionRow) =>
  Number(s.input_tokens) + Number(s.output_tokens) + Number(s.cache_read_tokens) + Number(s.cache_creation_tokens);

export default async function Usage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const lang = await getLang();
  const t = app[lang];
  const sp = await searchParams;
  const { supabase: db, workspace } = await currentWorkspace();
  const w = monthWindow(new Date());

  const [catalog, rows, devs, projectRows] = await Promise.all([
    readCatalog(db),
    readDaily(db, workspace.id, w.start, w.end),
    readDevelopers(db, workspace.id),
    db.from("sessions").select("project").eq("workspace_id", workspace.id).gte("started_at", w.start.toISOString()).limit(1000),
  ]);

  // Model filter options come from models actually used this month; each maps
  // to every raw id seen (snapshots included) so the filter is exact.
  const rawIds = new Map<string, Set<string>>();
  for (const r of rows) {
    const id = normalizeModelId(r.model);
    rawIds.set(id, (rawIds.get(id) ?? new Set()).add(r.model));
  }
  const models = summarize(rows, catalog, w.daysInMonth).byModel;
  const projects = [...new Set((projectRows.data ?? []).map((p) => p.project as string | null))];

  const sessions = await readSessions(db, workspace.id, w.start, {
    orderBy: "started_at",
    limit: TABLE_LIMIT,
    filters: {
      models: sp.model ? [...(rawIds.get(sp.model) ?? [sp.model])] : undefined,
      developer: sp.developer,
      project: sp.project,
      tool: sp.tool === "claude_code" || sp.tool === "codex" ? sp.tool : undefined,
    },
  });
  const devName = new Map(devs.map((d) => [d.id, developerName(d.email, t.unknownDev)]));
  const chart = sessions.slice(0, CHART_SESSIONS).reverse();
  const chartTitle = t.costPerSession.replace("{n}", String(chart.length));

  return (
    <>
      <PageHeader title={t.navUsage} right={<span className="text-[13px] text-ink-faint">{t.thisMonth}</span>} />
      <main className="flex flex-col gap-5 p-4 md:p-7">
        <FilterBar
          allLabel={t.filterAll}
          clearLabel={t.clearFilters}
          filters={[
            {
              name: "tool",
              label: t.filterTool,
              options: [
                { value: "claude_code", label: "Claude Code" },
                { value: "codex", label: "Codex CLI" },
              ],
            },
            { name: "model", label: t.filterModel, options: models.map((m) => ({ value: m.model, label: m.label })) },
            {
              name: "developer",
              label: t.filterDeveloper,
              options: devs.map((d) => ({ value: d.id, label: developerName(d.email, t.unknownDev) })),
            },
            {
              name: "project",
              label: t.filterProject,
              options: projects.map((p) => ({ value: p ?? "__none", label: p ?? t.noProject })),
            },
          ]}
        />

        {sessions.length === 0 ? (
          <p className="m-0 text-sm text-ink-muted">{t.noSessions}</p>
        ) : (
          <>
            <section className={`${card} p-5 md:p-6`}>
              <h2 className={`${cardTitle} mb-4`}>{chartTitle}</h2>
              <BarChart
                label={chartTitle}
                height={170}
                data={chart.map((s, i) => ({
                  key: s.id,
                  tick: String(i + 1),
                  value: s.cost_usd,
                  title: `${s.project ?? t.noProject} · ${dateTime(s.started_at, lang)}`,
                  detail: `${compact(tokensOf(s))} tokens · ${s.request_count} req`,
                }))}
              />
            </section>

            <section className={`${card} overflow-x-auto`}>
              <table className="w-full min-w-[720px] border-collapse">
                <thead>
                  <tr>
                    <th className={th}>{t.colSession}</th>
                    <th className={th}>{t.colModel}</th>
                    <th className={th}>{t.colDev}</th>
                    <th className={`${th} text-right`}>{t.colRequests}</th>
                    <th className={`${th} text-right`}>{t.colTokens}</th>
                    <th className={`${th} text-right`}>{t.colCost}</th>
                  </tr>
                </thead>
                <tbody className="[&_tr:last-child_td]:border-b-0">
                  {sessions.map((s) => (
                    <tr key={s.id}>
                      <td className={td}>
                        <div className="font-medium">{s.project ?? t.noProject}</div>
                        <div className="text-[11px] text-ink-faint">{dateTime(s.started_at, lang)}</div>
                      </td>
                      <td className={td}>{s.primary_model ? modelLabel(s.primary_model, catalog) : "—"}</td>
                      <td className={`${td} max-w-[220px] truncate`}>{devName.get(s.developer_id ?? "") ?? t.unknownDev}</td>
                      <td className={`${td} text-right font-mono`}>{s.request_count}</td>
                      <td className={`${td} text-right font-mono`}>{compact(tokensOf(s))}</td>
                      <td className={`${td} text-right font-mono font-semibold`}>{usd(s.cost_usd)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
            {sessions.length === TABLE_LIMIT && (
              <p className="m-0 text-xs text-ink-faint">{t.showingSessions.replace("{n}", String(TABLE_LIMIT))}</p>
            )}
          </>
        )}
      </main>
    </>
  );
}
