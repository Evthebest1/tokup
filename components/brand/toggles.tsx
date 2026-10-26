"use client";

import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import type { Lang } from "@/lib/i18n/lang";

export function LangToggle({ lang, label, className }: { lang: Lang; label: string; className?: string }) {
  const router = useRouter();
  const flip = () => {
    document.cookie = `lang=${lang === "en" ? "fr" : "en"}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  };
  return (
    <button
      type="button"
      onClick={flip}
      aria-label={label}
      className={cn("flex items-center gap-0.5 rounded-full bg-surface-300 p-[3px]", className)}
    >
      {(["en", "fr"] as const).map((l) => (
        <span
          key={l}
          className={cn(
            "flex-1 rounded-full px-2.5 py-[5px] text-center text-xs font-bold uppercase",
            l === lang ? "bg-brand-green text-on-green" : "text-ink-muted",
          )}
        >
          {l}
        </span>
      ))}
    </button>
  );
}

export function ThemeToggle({ label, className }: { label: string; className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  // Theme is unknown until mounted; render a stable placeholder icon to avoid hydration mismatch.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const dark = mounted && resolvedTheme === "dark";
  return (
    <button
      type="button"
      onClick={() => setTheme(dark ? "light" : "dark")}
      aria-label={label}
      className={cn("flex size-9 items-center justify-center rounded-[10px] border border-line bg-surface-200 text-ink-muted", className)}
    >
      {dark ? <Sun className="size-4" aria-hidden /> : <Moon className="size-4" aria-hidden />}
    </button>
  );
}
