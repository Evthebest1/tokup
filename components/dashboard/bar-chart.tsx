"use client";

import { Bar, BarChart as RBarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { usd } from "@/lib/format";

export type BarDatum = { key: string; tick: string; value: number; title: string; detail?: string };

// Single-series bar chart. Spend is drawn in a neutral ink tone: brand green
// means "saved" and yellow/orange mean "attention/urgency" (spec §7), so none
// of them can stand in for a plain spend series. SVG presentation attributes
// can't read CSS variables, so marks use currentColor from the wrapper's class.
export function BarChart({ data, label, height = 180 }: { data: BarDatum[]; label: string; height?: number }) {
  return (
    <div role="img" aria-label={label} className="text-ink-muted [&_.recharts-cartesian-grid_line]:stroke-line">
      <ResponsiveContainer width="100%" height={height}>
        <RBarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: 0 }} barCategoryGap={2}>
          <CartesianGrid vertical={false} strokeDasharray="0" />
          <XAxis
            dataKey="tick"
            tickLine={false}
            axisLine={false}
            interval="preserveStartEnd"
            minTickGap={16}
            tick={{ fontSize: 11, fill: "currentColor", opacity: 0.8 }}
          />
          <YAxis
            width={52}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v: number) => usd(v)}
            tick={{ fontSize: 11, fill: "currentColor", opacity: 0.8 }}
          />
          <Tooltip
            cursor={{ fill: "currentColor", opacity: 0.08 }}
            content={({ active, payload }) => {
              const d = active ? (payload?.[0]?.payload as BarDatum | undefined) : undefined;
              if (!d) return null;
              return (
                <div className="rounded-sm border border-line bg-surface-200 px-3 py-2 text-xs shadow-sm">
                  <div className="text-ink-muted">{d.title}</div>
                  <div className="font-mono text-sm font-semibold text-ink">{usd(d.value)}</div>
                  {d.detail && <div className="text-ink-faint">{d.detail}</div>}
                </div>
              );
            }}
          />
          <Bar dataKey="value" fill="currentColor" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
        </RBarChart>
      </ResponsiveContainer>
    </div>
  );
}
