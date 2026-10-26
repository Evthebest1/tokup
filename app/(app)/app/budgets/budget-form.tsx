"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { btnGhost, btnPrimary } from "@/components/dashboard/ui";
import type { Budget } from "@/lib/budgets";
import type { AppCopy } from "@/lib/i18n/app";
import { saveBudget, type SaveState } from "./actions";

type Option = { value: string; label: string };
const field = "rounded-[8px] border border-line bg-surface-300 px-3 py-2 text-[13px] text-ink";
const labelCls = "flex flex-col gap-1.5 text-[13px] font-semibold text-ink";

// One form for create and edit, shown inside a native <details> so it needs
// no dialog machinery; it closes itself after a successful save.
export function BudgetForm({
  t, budget, projects, developers, summary, summaryClass,
}: { t: AppCopy; budget?: Budget; projects: Option[]; developers: Option[]; summary: string; summaryClass: string }) {
  const [state, action, pending] = useActionState<SaveState, FormData>(saveBudget, { ok: false });
  const [scope, setScope] = useState<Budget["scope"]>(budget?.scope ?? "workspace");
  const details = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (state.ok && details.current) details.current.open = false;
  }, [state]);

  const options = scope === "project" ? projects : developers;
  return (
    <details ref={details} className="group">
      <summary className={`${summaryClass} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>{summary}</summary>
      <form action={action} className="mt-4 flex flex-col gap-4 rounded-md border border-line bg-surface-200 p-4 text-left">
        {budget && <input type="hidden" name="id" value={budget.id} />}
        <label className={labelCls}>
          {t.budgetName}
          <input name="name" required maxLength={80} defaultValue={budget?.name ?? ""} className={field} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelCls}>
            {t.budgetScope}
            <select name="scope" value={scope} onChange={(e) => setScope(e.target.value as Budget["scope"])} className={field}>
              <option value="workspace">{t.scopeWorkspace}</option>
              <option value="project">{t.scopeProject}</option>
              <option value="developer">{t.scopeDeveloper}</option>
            </select>
          </label>
          {scope !== "workspace" && (
            <label className={labelCls}>
              {scope === "project" ? t.scopeValueProject : t.scopeValueDeveloper}
              <select name="scope_value" required defaultValue={budget?.scope_value ?? ""} className={field}>
                <option value="" disabled>—</option>
                {options.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </label>
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelCls}>
            {t.budgetCap}
            <input name="cap" type="number" min="0.01" step="any" required defaultValue={budget?.cap_usd ?? budget?.cap_tokens ?? ""} className={`${field} font-mono`} />
          </label>
          <label className={labelCls}>
            {t.budgetCapUnit}
            <select name="unit" defaultValue={budget?.cap_tokens != null ? "tokens" : "usd"} className={field}>
              <option value="usd">{t.capUsd}</option>
              <option value="tokens">{t.capTokens}</option>
            </select>
          </label>
        </div>
        <label className={labelCls}>
          {t.sessionCap}
          <input name="session_cap" type="number" min="0.01" step="any" defaultValue={budget?.session_cap_usd ?? ""} className={`${field} font-mono`} />
          <span className="text-xs font-normal text-ink-faint">{t.sessionCapHelp}</span>
        </label>
        {state.error && <p role="alert" className="m-0 text-xs text-signal-red">{t.errBudget}</p>}
        <div className="flex gap-2.5">
          <button type="submit" disabled={pending} className={btnPrimary}>{t.save}</button>
          <button type="button" onClick={() => details.current && (details.current.open = false)} className={btnGhost}>{t.cancel}</button>
        </div>
      </form>
    </details>
  );
}
