"use client";

import { useId, useState } from "react";
import { cn } from "@/lib/utils";
import { computeRoi, type RoiInput } from "@/lib/roi";
import type { SiteCopy } from "@/lib/i18n/site";
import { card, field, statLabel } from "./ui";

const seg = (active: boolean) =>
  cn(
    "rounded-full px-2.5 py-[5px] text-xs font-bold transition-colors",
    active ? "bg-brand-green text-on-green" : "text-ink-muted hover:text-ink",
  );
const morph = "transition-[d] duration-300 ease-out motion-reduce:transition-none";
const fieldLabel ="mb-1.5 block text-[13px] font-semibold text-ink";

export function RoiCalculator({ t }: { t: SiteCopy }) {
  const [mode, setMode] = useState<RoiInput["mode"]>("estimate");
  const [teamSize, setTeamSize] = useState(20);
  const [customSpend, setCustomSpend] = useState("");
  const [timeframe, setTimeframe] = useState<RoiInput["timeframe"]>("month");
  // Kept for context only; it intentionally does not affect the estimate.
  const [customDevs, setCustomDevs] = useState("");
  const id = useId();
  const r = computeRoi({ mode, teamSize, customSpend, timeframe });

  const stats = [
    { label: t.roiSpendLabel, value: r.spend, color: "text-ink" },
    { label: t.roiMonthlyLabel, value: r.monthly, color: "text-brand-green-strong" },
    { label: t.roi12moLabel, value: r.annual, color: "text-brand-green-strong" },
  ];

  return (
    <div className={cn(card, "mx-auto flex max-w-[920px] flex-col gap-6 p-6 sm:p-9")}>
      <div className="flex flex-wrap gap-0.5 self-start rounded-full bg-surface-300 p-[3px]">
        <button type="button" aria-pressed={mode === "estimate"} className={seg(mode === "estimate")} onClick={() => setMode("estimate")}>
          {t.roiModeEstimate}
        </button>
        <button type="button" aria-pressed={mode === "custom"} className={seg(mode === "custom")} onClick={() => setMode("custom")}>
          {t.roiModeCustom}
        </button>
      </div>

      {mode === "estimate" ? (
        <div>
          <div className="mb-2.5 flex items-baseline justify-between gap-4">
            <label htmlFor={`${id}-team`} className="text-sm font-semibold text-ink">
              {t.roiSliderLabel}
            </label>
            <span className="font-mono text-lg font-bold text-ink">{teamSize}</span>
          </div>
          <input
            id={`${id}-team`}
            type="range"
            min={1}
            max={200}
            step={1}
            value={teamSize}
            onChange={(e) => setTeamSize(parseInt(e.target.value, 10) || 1)}
            className="w-full accent-brand-green"
          />
        </div>
      ) : (
        <div className="flex flex-wrap gap-4">
          <div className="flex-[1_1_220px]">
            <label htmlFor={`${id}-spend`} className={fieldLabel}>{t.roiCustomSpendLabel}</label>
            <input id={`${id}-spend`} className={cn(field, "font-mono")} type="number" min={0} step={1} inputMode="decimal" placeholder="2500"
              value={customSpend} onChange={(e) => setCustomSpend(e.target.value)} />
          </div>
          <div className="flex-[1_1_220px]">
            <label htmlFor={`${id}-tf`} className={fieldLabel}>{t.roiCustomTimeframeLabel}</label>
            <select id={`${id}-tf`} className={field} value={timeframe} onChange={(e) => setTimeframe(e.target.value as RoiInput["timeframe"])}>
              <option value="month">{t.roiTfMonth}</option>
              <option value="year">{t.roiTfYear}</option>
            </select>
          </div>
          <div className="flex-[1_1_220px]">
            <label htmlFor={`${id}-devs`} className={fieldLabel}>{t.roiCustomDevsLabel}</label>
            <input id={`${id}-devs`} className={cn(field, "font-mono")} type="number" min={1} step={1} placeholder="20"
              value={customDevs} onChange={(e) => setCustomDevs(e.target.value)} />
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-stretch gap-6">
        <div className="flex min-w-0 flex-[1_1_260px] flex-col gap-3.5" aria-live="polite">
          {stats.map((s) => (
            <div key={s.label} className="rounded-[12px] bg-surface-300 p-[18px]">
              <div className={statLabel}>{s.label}</div>
              <div className={cn("mt-1.5 font-mono text-[22px] font-bold", s.color)}>{s.value}</div>
            </div>
          ))}
        </div>
        <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-2.5 rounded-[12px] bg-surface-300 p-[18px]">
          <div className={statLabel}>{t.roiChartLabel}</div>
          <svg viewBox="0 0 280 170" className="h-auto w-full" role="img" aria-label={t.roiChartLabel}>
            {r.gridlines.map((g) => (
              <g key={g.label}>
                <line x1={6} x2={274} y1={g.y} y2={g.y} stroke="var(--line)" strokeWidth={1} />
                <text x={6} y={g.y - 3} fontSize={8} fill="var(--ink-faint)" className="font-mono">{g.label}</text>
              </g>
            ))}
            {/* `d` transitions where supported (Chromium, Firefox); elsewhere the lines just jump. */}
            <path d={r.areaPath} fill="var(--brand-green)" opacity={0.18} className={morph} />
            <path d={r.asisPath} fill="none" stroke="var(--ink-faint)" strokeWidth={2} strokeDasharray="4 3" className={morph} />
            <path d={r.tokupPath} fill="none" stroke="var(--brand-green-strong)" strokeWidth={2.5} className={morph} />
          </svg>
          <div className="flex flex-wrap gap-4">
            <div className="flex items-center gap-1.5 text-xs text-ink-muted">
              <span className="inline-block h-0.5 w-3.5 bg-ink-faint" />
              {t.roiLegendAsis}
            </div>
            <div className="flex items-center gap-1.5 text-xs text-ink-muted">
              <span className="inline-block h-0.5 w-3.5 bg-brand-green-strong" />
              {t.roiLegendTokup}
            </div>
          </div>
        </div>
      </div>

      <p className="m-0 text-xs leading-normal text-ink-faint">{t.roiDisclaimer}</p>
    </div>
  );
}
