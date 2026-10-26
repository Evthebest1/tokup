"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

export type FilterDef = { name: string; label: string; options: { value: string; label: string }[] };

// Filters live in the URL, so a filtered view can be bookmarked or shared.
export function FilterBar({ filters, allLabel, clearLabel }: { filters: FilterDef[]; allLabel: string; clearLabel: string }) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const set = (name: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    router.push(next.size ? `${path}?${next}` : path);
  };
  const active = filters.some((f) => params.get(f.name));
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {filters.map((f) => {
        const value = params.get(f.name) ?? "";
        return (
          <label key={f.name} className="flex items-center">
            <span className="sr-only">{f.label}</span>
            <select
              value={value}
              onChange={(e) => set(f.name, e.target.value)}
              className={`cursor-pointer rounded-full border px-3.5 py-[7px] text-[13px] font-medium ${
                value ? "border-brand-green bg-brand-green text-on-green" : "border-line bg-surface-300 text-ink-muted"
              }`}
            >
              <option value="">
                {f.label}: {allLabel}
              </option>
              {f.options.map((o) => (
                <option key={o.value} value={o.value}>
                  {f.label}: {o.label}
                </option>
              ))}
            </select>
          </label>
        );
      })}
      {active && (
        <button type="button" onClick={() => router.push(path)} className="px-2 text-[13px] font-semibold text-ink-faint hover:text-ink">
          {clearLabel}
        </button>
      )}
    </div>
  );
}
