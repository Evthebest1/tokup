"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import type { SiteCopy } from "@/lib/i18n/site";
import { btnPrimary, field } from "./ui";

type Status = "idle" | "sending" | "sent" | "error" | "invalid";

export function ContactForm({ t }: { t: SiteCopy }) {
  const [status, setStatus] = useState<Status>("idle");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    setStatus("sending");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (res.ok) {
        form.reset();
        setStatus("sent");
      } else {
        setStatus(res.status === 400 ? "invalid" : "error");
      }
    } catch {
      setStatus("error");
    }
  }

  const message =
    status === "sent" ? t.formSent : status === "error" ? t.formError : status === "invalid" ? t.formInvalid : null;

  return (
    <form onSubmit={onSubmit} className="flex min-w-0 flex-[2_1_380px] flex-col gap-3.5 sm:min-w-[280px]">
      <div className="flex flex-wrap gap-3.5">
        <input name="name" aria-label={t.formName} placeholder={t.formName} required maxLength={200} autoComplete="name"
          className={cn(field, "flex-[1_1_180px]")} />
        <input name="email" type="email" aria-label={t.formEmail} placeholder={t.formEmail} required maxLength={320} autoComplete="email"
          className={cn(field, "flex-[1_1_180px]")} />
      </div>
      <textarea name="message" aria-label={t.formMessage} placeholder={t.formMessage} required maxLength={5000} rows={4}
        className={field} />
      {/* Honeypot: hidden from people and assistive tech; bots fill it. */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <input name="company" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={status === "sending"} className={btnPrimary}>
          {status === "sending" ? t.formSending : t.formSend}
        </button>
        <p role="status" className={cn("m-0 text-[13px]", status === "sent" ? "text-brand-green-strong" : "text-signal-red")}>
          {message}
        </p>
      </div>
    </form>
  );
}
