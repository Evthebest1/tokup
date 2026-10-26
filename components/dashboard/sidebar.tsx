"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Gauge, LayoutDashboard, Settings, Stethoscope } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { LangToggle, ThemeToggle } from "@/components/brand/toggles";
import { cn } from "@/lib/utils";
import type { AppCopy } from "@/lib/i18n/app";
import type { Lang } from "@/lib/i18n/lang";

// v1 shows only screens that exist.
// Fleet, Team and Ask Tokup are deferred per spec §9 and stay hidden.
export function Sidebar({
  t, lang, workspaceName, email, openFindings,
}: { t: AppCopy; lang: Lang; workspaceName: string; email: string; openFindings: number }) {
  const path = usePathname();
  const items = [
    { href: "/app", label: t.navOverview, icon: LayoutDashboard, badge: 0 },
    { href: "/app/usage", label: t.navUsage, icon: BarChart3, badge: 0 },
    { href: "/app/diagnostics", label: t.navDiagnostics, icon: Stethoscope, badge: openFindings },
    { href: "/app/budgets", label: t.navBudgets, icon: Gauge, badge: 0 },
    { href: "/app/settings", label: t.navSettings, icon: Settings, badge: 0 },
  ];
  return (
    <aside className="flex shrink-0 flex-col gap-4 border-b border-line bg-surface-200 px-4 py-4 md:sticky md:top-0 md:h-screen md:w-60 md:gap-5 md:overflow-y-auto md:border-r md:border-b-0 md:py-5">
      <div className="flex items-center justify-between gap-3 px-1">
        <Logo size="sm" />
        <div className="flex items-center gap-2 md:hidden">
          <LangToggle lang={lang} label={t.langToggleLabel} />
          <ThemeToggle label={t.themeToggleLabel} />
        </div>
      </div>

      <div className="hidden items-center gap-2 rounded-md border border-line bg-surface-300 px-3 py-2.5 text-[13px] font-semibold text-ink md:flex">
        <span aria-hidden className="size-[18px] shrink-0 rounded-[5px] bg-brand-green" />
        <span className="truncate">{workspaceName}</span>
      </div>

      <nav aria-label={t.mainNav} className="-mx-1 flex gap-0.5 overflow-x-auto md:mx-0 md:flex-col">
        {items.map(({ href, label, icon: Icon, badge }) => {
          const active = href === "/app" ? path === "/app" : path.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex shrink-0 items-center gap-2.5 rounded-[8px] px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors",
                active ? "bg-surface-300 text-ink" : "text-ink-muted hover:bg-surface-300 hover:text-ink",
              )}
            >
              <Icon className="size-4" aria-hidden />
              {label}
              {badge > 0 && (
                // Yellow = open recommendation (brand §7); red is reserved for critical states.
                <span className="rounded-full bg-brand-yellow px-1.5 font-mono text-[11px] font-semibold text-[#16140f]">{badge}</span>
              )}
              <span aria-hidden className={cn("ml-auto hidden size-1.5 rounded-full md:block", active && "bg-brand-green")} />
            </Link>
          );
        })}
      </nav>

      <div className="hidden flex-1 md:block" />

      <div className="hidden gap-2 md:flex">
        <LangToggle lang={lang} label={t.langToggleLabel} className="flex-1" />
        <ThemeToggle label={t.themeToggleLabel} />
      </div>

      <div className="hidden items-center gap-2.5 rounded-md bg-surface-300 p-2 md:flex">
        <span aria-hidden className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-green text-xs font-bold text-on-green uppercase">
          {email.slice(0, 2)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-semibold text-ink">{email}</div>
          <div className="text-[11px] text-ink-faint">{t.teamAdmin}</div>
        </div>
      </div>
      <form action="/auth/sign-out" method="post" className="hidden md:block">
        <button className="px-2 text-xs font-semibold text-ink-faint hover:text-ink">{t.signOut}</button>
      </form>
    </aside>
  );
}
