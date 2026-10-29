"use client";

import { useState, useTransition } from "react";
import { btnPrimary } from "@/components/dashboard/ui";
import type { AppCopy } from "@/lib/i18n/app";
import { updateWorkspace } from "./actions";

export function WorkspaceForm({ t, name, billingMode, aggregateOptOut }: {
  t: AppCopy; name: string; billingMode: "api" | "subscription"; aggregateOptOut: boolean;
}) {
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");
  const [pending, start] = useTransition();
  const submit = (fd: FormData) =>
    start(async () => setStatus((await updateWorkspace(fd)).ok ? "saved" : "error"));

  return (
    <form action={submit} onChange={() => setStatus("idle")} className="flex flex-col gap-5">
      <label className="flex flex-col gap-1.5">
        <span className="text-[13px] font-semibold text-ink">{t.workspaceName}</span>
        <input
          name="name"
          defaultValue={name}
          required
          maxLength={80}
          className="rounded-[8px] border border-line bg-surface-300 px-3 py-2 text-[13px] text-ink"
        />
      </label>

      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="mb-1 text-[13px] font-semibold text-ink">{t.billingTitle}</legend>
        <p className="m-0 mb-1 text-xs text-ink-muted">{t.billingSub}</p>
        {(["api", "subscription"] as const).map((mode) => (
          <label key={mode} className="flex cursor-pointer items-center gap-2.5 text-[13px] text-ink">
            <input type="radio" name="billing_mode" value={mode} defaultChecked={billingMode === mode} className="accent-brand-green" />
            {mode === "api" ? t.billingApi : t.billingSubscription}
          </label>
        ))}
      </fieldset>

      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="mb-1 text-[13px] font-semibold text-ink">{t.aggregateTitle}</legend>
        <p className="m-0 mb-1 text-xs text-ink-muted">{t.aggregateSub}</p>
        <input type="hidden" name="aggregate_shown" value="1" />
        <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-ink">
          <input type="checkbox" name="aggregate_opt_out" defaultChecked={aggregateOptOut} className="accent-brand-green" />
          {t.aggregateOptOut}
        </label>
      </fieldset>

      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className={btnPrimary}>{t.save}</button>
        {status === "saved" && <span role="status" className="text-xs text-brand-green">{t.saved}</span>}
        {status === "error" && <span role="alert" className="text-xs text-signal-red">{t.errSave}</span>}
      </div>
    </form>
  );
}
