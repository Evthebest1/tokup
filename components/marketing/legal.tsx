import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { wrap } from "@/components/marketing/ui";

// Shared layout for /privacy, /terms, /cookies and /dpa.
export const CONTACT = "hello@tokup.dev";

export const h2 = "mt-10 mb-3 text-xl font-semibold text-ink";
export const h3 = "mt-6 mb-2 text-base font-semibold text-ink";
export const p = "my-3 text-[15px] leading-relaxed text-ink-muted";
export const ul = "my-3 list-disc space-y-1.5 pl-6 text-[15px] leading-relaxed text-ink-muted";
export const a = "text-brand-green";
export const table = "w-full text-[14px] leading-relaxed text-ink-muted";
export const th = "border-b border-line py-2 pr-4 text-left font-semibold text-ink";
export const td = "border-b border-line py-2 pr-4 align-top";

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <main className={`${wrap} max-w-[760px] py-12`}>
      <Link href="/" aria-label="Tokup home"><Logo size="sm" /></Link>
      <h1 className="mt-10 mb-2 text-[32px] font-bold leading-tight text-ink">{title}</h1>
      <p className="text-sm text-ink-faint">Last updated: {updated}</p>
      {children}
    </main>
  );
}

export function Mail() {
  return <a className={a} href={`mailto:${CONTACT}`}>{CONTACT}</a>;
}
