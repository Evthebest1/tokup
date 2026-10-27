"use client";

import { useActionState, useState } from "react";
import type { AppCopy } from "@/lib/i18n/app";
import { btnPrimary, field } from "@/components/marketing/ui";
import { sendMagicLink, type AuthMode, type SignInState } from "./actions";

export function SignInForm({ t, mode, linkError }: { t: AppCopy; mode: AuthMode; linkError: "link" | "oauth" | null }) {
  const [state, action, pending] = useActionState<SignInState, FormData>(sendMagicLink, { status: "idle" });
  const [retrying, setRetrying] = useState(false);

  if (state.status === "sent" && !retrying) {
    return (
      <div className="flex flex-col gap-3" role="status">
        <h2 className="m-0 text-lg font-semibold text-ink">{t.checkInbox}</h2>
        <p className="m-0 text-sm leading-relaxed text-ink-muted">
          {t.checkInboxSub.replace("{email}", state.email)}
        </p>
        <button type="button" onClick={() => setRetrying(true)} className="w-fit text-sm font-semibold text-brand-green hover:underline">
          {t.useDifferentEmail}
        </button>
      </div>
    );
  }

  const error =
    state.status === "error"
      ? { invalid: t.errInvalidEmail, rate: t.errRateLimited, generic: t.errGeneric, no_account: t.errNoAccount }[state.error]
      : linkError && !retrying
        ? linkError === "oauth" ? t.errOAuth : t.errLinkExpired
        : null;

  return (
    <form action={(fd) => { setRetrying(false); action(fd); }} className="flex flex-col gap-3" noValidate>
      <input type="hidden" name="mode" value={mode} />
      <label htmlFor="email" className="text-[13px] font-semibold text-ink">{t.emailLabel}</label>
      <input
        id="email"
        name="email"
        type="email"
        autoComplete="email"
        required
        autoFocus
        defaultValue={state.status === "idle" ? "" : state.email}
        placeholder={t.emailPlaceholder}
        aria-invalid={state.status === "error" && state.error === "invalid"}
        aria-describedby={error ? "signin-error" : undefined}
        className={field}
      />
      {error && (
        <p id="signin-error" role="alert" className="m-0 text-[13px] text-signal-red">{error}</p>
      )}
      <button type="submit" disabled={pending} className={`${btnPrimary} mt-1 w-full`}>
        {pending ? t.sending : mode === "signup" ? t.signUpCta : t.sendLink}
      </button>
    </form>
  );
}
