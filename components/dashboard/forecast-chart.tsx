"use client";

import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { compact, usd } from "@/lib/format";

type Point = { day: number; actual: number | null; asIs: number | null; ifFixed: number | null };

// Cumulative spend through today, then the two month-end projections.
// Colors by meaning (brand §7): green = the savings path; as-is is neutral and
// dashed (a projection, not a fact); the cap is a dotted reference. Each line is
// also named in the legend and by dash style, so identity never rests on color.
// SVG presentation attributes can't read CSS variables, so strokes are set
// through classes on the wrapper.
export function ForecastChart({
  data, cap, metric, labels,
}: {
  data: Point[];
  cap: number;
  metric: "usd" | "tokens";
  labels: { actual: string; asIs: string; ifFixed: string; cap: string; title: string };
}) {
  const fmt = (v: number) => (metric === "usd" ? usd(v) : compact(v));
  return (
    <div
      role="img"
      aria-label={labels.title}
      className="text-ink-muted [&_.recharts-cartesian-grid_line]:stroke-line [&_.fc-actual_.recharts-curve]:stroke-ink [&_.fc-asis_.recharts-curve]:stroke-ink-muted [&_.fc-fixed_.recharts-curve]:stroke-brand-green [&_.fc-cap_line]:stroke-ink-faint"
    >
      <ResponsiveContainer width="100%" height={220}>
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="day" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={16} tick={{ fontSize: 11, fill: "currentColor" }} />
          <YAxis width={56} tickLine={false} axisLine={false} tickFormatter={fmt} tick={{ fontSize: 11, fill: "currentColor" }} />
          <ReferenceLine y={cap} className="fc-cap" strokeDasharray="2 4" ifOverflow="extendDomain" label={{ value: labels.cap, position: "insideTopLeft", fontSize: 11, fill: "currentColor" }} />
          <Tooltip
            content={({ active, payload, label }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload as Point;
              const rows = [
                [labels.actual, p.actual],
                [labels.asIs, p.actual == null ? p.asIs : null],
                [labels.ifFixed, p.actual == null ? p.ifFixed : null],
              ].filter(([, v]) => v != null) as [string, number][];
              return (
                <div className="rounded-sm border border-line bg-surface-200 px-3 py-2 text-xs shadow-sm">
                  <div className="mb-1 text-ink-faint">{label}</div>
                  {rows.map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-4 text-ink-muted">
                      {k} <span className="font-mono font-semibold text-ink">{fmt(v)}</span>
                    </div>
                  ))}
                </div>
              );
            }}
          />
          <Line className="fc-actual" dataKey="actual" stroke="currentColor" strokeWidth={2} dot={false} connectNulls={false} isAnimationActive={false} />
          <Line className="fc-asis" dataKey="asIs" stroke="currentColor" strokeWidth={2} strokeDasharray="6 4" dot={false} isAnimationActive={false} />
          <Line className="fc-fixed" dataKey="ifFixed" stroke="currentColor" strokeWidth={2} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
      <div className="mt-3 flex flex-wrap gap-4 text-xs text-ink-muted">
        <Legend swatch="border-t-2 border-ink" label={labels.actual} />
        <Legend swatch="border-t-2 border-dashed border-ink-muted" label={labels.asIs} />
        <Legend swatch="border-t-2 border-brand-green" label={labels.ifFixed} />
        <Legend swatch="border-t-2 border-dotted border-ink-faint" label={labels.cap} />
      </div>
    </div>
  );
}

function Legend({ swatch, label }: { swatch: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span aria-hidden className={`inline-block w-4 ${swatch}`} />
      {label}
    </span>
  );
}
