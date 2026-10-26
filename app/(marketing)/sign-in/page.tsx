import Link from "next/link";
import type { Metadata } from "next";
import { Logo } from "@/components/brand/logo";
import { LangToggle, ThemeToggle } from "@/components/brand/toggles";
import { card } from "@/components/marketing/ui";
import { app } from "@/lib/i18n/app";
import { getLang } from "@/lib/i18n/lang";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in — Tokup" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const lang = await getLang();
  const t = app[lang];
  const { error } = await searchParams;

  return (
    <main className="flex min-h-screen flex-col bg-surface-100">
      <header className="flex items-center justify-between px-6 py-5">
        <Link href="/" aria-label="Tokup home"><Logo size="sm" /></Link>
        <div className="flex items-center gap-2.5">
          <LangToggle lang={lang} label={t.langToggleLabel} />
          <ThemeToggle label={t.themeToggleLabel} />
        </div>
      </header>
      <div className="flex flex-1 items-center justify-center px-4 pb-24">
        <div className="w-full max-w-[400px]">
          <div className={`${card} flex flex-col gap-6 p-8`}>
            <div className="flex flex-col gap-2">
              <h1 className="m-0 text-2xl font-bold text-ink">{t.signInTitle}</h1>
              <p className="m-0 text-sm leading-relaxed text-ink-muted">{t.signInSub}</p>
            </div>
            <SignInForm t={t} linkError={error === "link"} />
          </div>
          <Link href="/" className="mt-5 block text-center text-[13px] text-ink-faint hover:text-ink">{t.backHome}</Link>
        </div>
      </div>
    </main>
  );
}
