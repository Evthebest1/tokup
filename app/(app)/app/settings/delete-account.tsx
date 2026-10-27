"use client";

import { useRef, useState, useTransition } from "react";
import { btnGhost } from "@/components/dashboard/ui";
import type { AppCopy } from "@/lib/i18n/app";
import { deleteAccount } from "./actions";

// text-on-green is the theme's on-accent ink (white on light, near-black on dark): passes AA on both reds.
const btnDanger =
  "inline-flex items-center justify-center rounded-md bg-signal-red px-4 py-2.5 text-[13px] font-semibold text-on-green hover:opacity-90 disabled:opacity-50";

export function DeleteAccount({ t, email }: { t: AppCopy; email: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<"mismatch" | "failed" | null>(null);
  const [pending, start] = useTransition();
  const matches = typed.trim().toLowerCase() === email.toLowerCase();

  const close = () => {
    dialog.current?.close();
    setTyped("");
    setError(null);
  };
  const submit = (fd: FormData) =>
    start(async () => {
      const res = await deleteAccount(fd); // redirects on success
      setError(res.error);
    });

  return (
    <>
      <p className="m-0 mb-4 text-[13px] text-ink-muted">{t.deleteSub}</p>
      <button type="button" onClick={() => dialog.current?.showModal()} className={btnDanger}>
        {t.deleteButton}
      </button>

      <dialog
        ref={dialog}
        onClose={close}
        aria-labelledby="delete-title"
        className="m-auto w-[min(480px,calc(100%-32px))] rounded-lg border border-line bg-surface-200 p-6 text-ink backdrop:bg-black/50"
      >
        <form action={submit} className="flex flex-col gap-4">
          <h2 id="delete-title" className="m-0 text-base font-semibold">{t.deleteTitle}</h2>
          <p className="m-0 text-[13px] text-ink-muted">{t.deleteWarn}</p>
          <ul className="m-0 list-disc pl-5 text-[13px] text-ink-muted">
            {[t.deleteItem1, t.deleteItem2, t.deleteItem3, t.deleteItem4].map((item) => <li key={item}>{item}</li>)}
          </ul>
          <p className="m-0 border-l-2 border-signal-red pl-3 text-[13px] font-semibold">{t.deleteIrreversible}</p>
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] text-ink">
              {t.deleteConfirmLabel} <span className="font-mono">{email}</span>
            </span>
            <input
              name="confirm"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              className="rounded-[8px] border border-line bg-surface-300 px-3 py-2 text-[13px] text-ink"
            />
          </label>
          {error && (
            <p role="alert" className="m-0 text-xs text-signal-red">
              {error === "mismatch" ? t.deleteMismatch : t.deleteFailed}
            </p>
          )}
          <div className="flex justify-end gap-3">
            <button type="button" onClick={close} className={btnGhost}>{t.cancel}</button>
            <button type="submit" disabled={!matches || pending} className={btnDanger}>
              {pending ? t.deleting : t.deleteForever}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
