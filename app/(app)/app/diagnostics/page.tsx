import Link from "next/link";
import { Callout } from "@/components/dashboard/callout";
import { PageHeader } from "@/components/dashboard/page-header";
import { SeverityTag } from "@/components/dashboard/severity-tag";
import { btnGhost, card } from "@/components/dashboard/ui";
import { developerName, readCatalog, readDevelopers } from "@/lib/dashboard";
import { ensureFreshDiagnostics } from "@/lib/diagnostics";
import { routeModelPayload } from "@/lib/apply";
import { entitled } from "@/lib/billing";
import { readAppliedFixes, readOpenFindings, renderFinding } from "@/lib/findings";
import { dateTime, usd } from "@/lib/format";
import { app } from "@/lib/i18n/app";
import { getLang } from "@/lib/i18n/lang";
import { modelLabel } from "@/lib/usage";
import { cn } from "@/lib/utils";
import { currentWorkspace } from "@/lib/workspace";
import { dismissFinding } from "./actions";
import { ApplyFixPanel, RevertButton } from "./fix-controls";

const SEVERITIES = ["high", "medium", "low"] as const;

export default async function Diagnostics({ searchParams }: { searchParams: Promise<{ severity?: string }> }) {
  const lang = await getLang();
  const t = app[lang];
  const { severity } = await searchParams;
  const { supabase: db, workspace } = await currentWorkspace();
  await ensureFreshDiagnostics(workspace.id, workspace.diagnostics_ran_at);

  const [findings, applied, catalog, devs, ranAt] = await Promise.all([
    readOpenFindings(db, workspace.id),
    readAppliedFixes(db, workspace.id),
    readCatalog(db),
    readDevelopers(db, workspace.id),
    db.from("workspaces").select("diagnostics_ran_at, plan, subscription_status").eq("id", workspace.id).single(),
  ]);
  // Model routing is part of Individual/Team; hide any created before a downgrade.
  const routing = entitled(ranAt.data, "model_routing");
  const visible = routing ? findings : findings.filter((f) => f.rule_id !== "model_routing" && f.rule_id !== "oversized_model");
  const devMap = new Map(devs.map((d) => [d.id, developerName(d.email, t.unknownDev)]));
  const devName = (id: string | null) => (id ? (devMap.get(id) ?? t.unknownDev) : t.unknownDev);
  const shown = SEVERITIES.includes(severity as never) ? visible.filter((f) => f.severity === severity) : visible;
  const checkedAt = ranAt.data?.diagnostics_ran_at ? dateTime(ranAt.data.diagnostics_ran_at, lang) : null;

  // Model routing can be applied in two confidence states. Wherever Apply
  // appears, the state must be impossible to miss: a general-guidance fix is
  // an unproven heuristic, a proven one rests on the user's own sessions.
  const Confidence = ({ f }: { f: (typeof findings)[number] }) => {
    if (f.params.confidence === "general") return <Callout lead={t.routingGeneralLead} body={t.routingGeneralBody} />;
    if (f.params.confidence !== "proven") return null;
    return (
      <div className="flex items-center gap-2 text-[13px] font-semibold text-ink">
        <span aria-hidden className="size-2 shrink-0 rounded-full bg-brand-green" />
        {t.routingProven
          .replace("{n}", String(f.params.proofSessions ?? ""))
          .replace("{model}", modelLabel(String(f.params.suggestedModel), catalog))}
      </div>
    );
  };

  // Server-rendered instructions for the one mechanical fix in v1 (model routing).
  const ApplyPanel = ({ f }: { f: (typeof findings)[number] }) => {
    const payload = routeModelPayload(f.params);
    const codex = payload.tool === "codex";
    const file = codex ? payload.file : payload.project ? `.claude/settings.json (${payload.project})` : "~/.claude/settings.json";
    const from = modelLabel(payload.fromModel, catalog);
    const to = modelLabel(payload.toModel, catalog);
    return (
      <ApplyFixPanel
        id={f.id}
        payload={payload}
        note={<Confidence f={f} />}
        c={{
          applyFix: t.applyFix,
          intro: t.applyIntro.replace("{file}", file),
          merge: (codex ? t.applyMergeCodex : t.applyMerge).replace("{from}", from),
          confirm: t.applyConfirm,
          next: t.applyNext.replace("{to}", to),
          copy: t.copy,
          copied: t.copied,
        }}
      />
    );
  };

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
            const count = s ? visible.filter((f) => f.severity === s).length : visible.length;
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

        {!routing && (
          <p className="m-0 text-[13px] text-ink-muted">
            {t.routingLocked} <Link href="/app/settings#billing" className="font-semibold text-ink hover:text-brand-green">{t.routingLockedCta}</Link>
          </p>
        )}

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
                    {f.fix_kind === "apply" && <div className="mt-3"><Confidence f={f} /></div>}
                  </div>
                  <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                    <div className="flex gap-2">
                      <form action={dismissFinding.bind(null, f.id)}>
                        <button className={btnGhost}>{t.dismiss}</button>
                      </form>
                    </div>
                    {f.fix_kind === "apply" && (f.rule_id === "model_routing" || f.rule_id === "oversized_model") && <ApplyPanel f={f} />}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {applied.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="m-0 mt-2 text-sm font-semibold text-ink-muted">{t.appliedTitle}</h2>
            <ul className="m-0 flex list-none flex-col gap-3 p-0">
              {applied.map((f) => {
                const copy = renderFinding(f, t, { devName, catalog, lang });
                const verified = f.action.verified_at;
                return (
                  <li key={f.id} className={`${card} flex flex-col gap-3 p-[18px] sm:flex-row sm:items-center sm:gap-3.5`}>
                    <span
                      className={cn(
                        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
                        verified ? "bg-brand-green text-on-green" : "bg-surface-300 text-ink-muted",
                      )}
                    >
                      {verified
                        ? t.statusVerified.replace("{when}", dateTime(verified, lang))
                        : t.statusPending.replace("{to}", modelLabel(f.action.payload.toModel, catalog))}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-ink">{copy.title}</div>
                      <div className="mt-1 text-[13px] text-ink-muted">{copy.sub}</div>
                    </div>
                    <RevertButton id={f.id} label={t.revert} confirmText={t.revertConfirm} />
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </main>
    </>
  );
}
