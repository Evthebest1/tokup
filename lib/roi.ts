// Ported exactly from the homepage prototype's renderVals().
export const ADOPTION = 0.65;
export const PRICE_PER_SEAT = 55;
export const SAVINGS_RATE = 0.25;

export type RoiInput = {
  mode: "estimate" | "custom";
  teamSize: number;
  customSpend: string; // raw input value; empty or <= 0 falls back to the estimate
  timeframe: "month" | "year";
};

export const fmtUsd = (n: number) => "$" + Math.round(n).toLocaleString("en-US");
const fmtCompact = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 1 });

/** Smallest 1, 2 or 5 × 10^n that is >= v (v > 0). */
export function niceCeil(v: number) {
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 5, 10].map((m) => m * p).find((n) => n >= v * (1 - 1e-9))!;
}

export function computeRoi({ mode, teamSize, customSpend, timeframe }: RoiInput) {
  const estimate = teamSize * ADOPTION * PRICE_PER_SEAT;
  const customRaw = parseFloat(customSpend);
  const customEntered = !isNaN(customRaw) && customRaw > 0;
  const customMonthly = customEntered ? (timeframe === "year" ? customRaw / 12 : customRaw) : 0;

  const monthlySpend = mode === "custom" && customEntered ? customMonthly : estimate;
  const monthlySavings = monthlySpend * SAVINGS_RATE;
  const annualSavings = monthlySavings * 12;

  // 12-month cumulative chart in a 280x170 viewBox.
  const w = 280, h = 170, padL = 6, padR = 6, padT = 16, padB = 8;
  const plotW = w - padL - padR, plotH = h - padT - padB;
  const months = 12;
  // Fixed 1-2-5 steps rather than fitting the data exactly, so the lines visibly move as inputs change.
  const maxVal = niceCeil(Math.max(monthlySpend * months, 1));
  const xAt = (i: number) => padL + (plotW * i) / (months - 1);
  const yAt = (v: number) => padT + plotH - (plotH * v) / maxVal;
  const asisPts: [number, number][] = [];
  const tokupPts: [number, number][] = [];
  for (let i = 0; i < months; i++) {
    asisPts.push([xAt(i), yAt(monthlySpend * (i + 1))]);
    tokupPts.push([xAt(i), yAt(monthlySpend * (1 - SAVINGS_RATE) * (i + 1))]);
  }
  const pt = (p: [number, number]) => p[0].toFixed(1) + "," + p[1].toFixed(1);
  const toPath = (pts: [number, number][]) => "M " + pts.map(pt).join(" L ");
  const asisPath = toPath(asisPts);
  const tokupPath = toPath(tokupPts);
  const areaPath = asisPath + " L " + tokupPts.slice().reverse().map(pt).join(" L ") + " Z";

  return {
    monthlySpend,
    monthlySavings,
    annualSavings,
    spend: fmtUsd(monthlySpend),
    monthly: fmtUsd(monthlySavings),
    annual: fmtUsd(annualSavings),
    asisPath,
    tokupPath,
    areaPath,
    // Gridlines at 100% and 50% of the axis, in viewBox coordinates.
    gridlines: [maxVal, maxVal / 2].map((v) => ({ y: yAt(v), label: fmtCompact.format(v) })),
  };
}
