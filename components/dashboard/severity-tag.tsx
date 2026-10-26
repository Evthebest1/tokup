import type { AppCopy } from "@/lib/i18n/app";

// Brand §7: orange = urgency / cost outlier, yellow = attention / open
// recommendation, faint ink = low. Red stays reserved for critical states.
const STYLE = {
  high: "bg-brand-orange text-[#16140f]",
  medium: "bg-brand-yellow text-[#16140f]",
  low: "bg-surface-300 text-ink-muted",
} as const;

export function SeverityTag({ severity, t }: { severity: "high" | "medium" | "low"; t: AppCopy }) {
  const label = { high: t.sevHigh, medium: t.sevMedium, low: t.sevLow }[severity];
  return (
    <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-medium leading-[1.4] ${STYLE[severity]}`}>
      {label}
    </span>
  );
}
