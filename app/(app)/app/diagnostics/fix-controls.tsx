"use client";

import { useTransition, type ReactNode } from "react";
import { CodeBlock } from "@/components/dashboard/code-block";
import { btnGhost, btnPrimary } from "@/components/dashboard/ui";
import type { RouteModelPayload } from "@/lib/apply";
import { applyFix, revertFix } from "./actions";

type Copy = { applyFix: string; intro: string; merge: string; confirm: string; next: string; copy: string; copied: string };

// Native <details>: the instructions open in place, no dialog machinery.
export function ApplyFixPanel({ id, payload, c, note }: { id: string; payload: RouteModelPayload; c: Copy; note?: ReactNode }) {
  const [pending, start] = useTransition();
  return (
    <details className="group">
      <summary className={`${btnPrimary} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>{c.applyFix}</summary>
      <div className="mt-3 flex flex-col gap-2.5 rounded-md border border-line bg-surface-100 p-4 text-left sm:w-[440px]">
        {note}
        <p className="m-0 text-[13px] text-ink">{c.intro}</p>
        <CodeBlock code={payload.snippet} copy={c.copy} copied={c.copied} />
        <p className="m-0 text-xs text-ink-faint">{c.merge}</p>
        <button type="button" disabled={pending} onClick={() => start(() => applyFix(id))} className={`${btnPrimary} self-start`}>
          {c.confirm}
        </button>
        <p className="m-0 text-xs text-ink-faint">{c.next}</p>
      </div>
    </details>
  );
}

export function RevertButton({ id, label, confirmText }: { id: string; label: string; confirmText: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => window.confirm(confirmText) && start(() => revertFix(id))}
      className={btnGhost}
    >
      {label}
    </button>
  );
}
