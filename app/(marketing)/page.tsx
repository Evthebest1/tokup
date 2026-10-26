import { Logo } from "@/components/brand/logo";
import { LangToggle, ThemeToggle } from "@/components/brand/toggles";
import { getLang } from "@/lib/i18n/lang";

// Placeholder until the homepage is built (plan step 9).
export default async function Home() {
  const lang = await getLang();
  return (
    <main className="flex min-h-screen items-center justify-center gap-4">
      <Logo />
      <LangToggle lang={lang} label="Switch language" />
      <ThemeToggle label="Toggle dark mode" />
      <span className="font-mono text-brand-green">$4,280</span>
    </main>
  );
}
