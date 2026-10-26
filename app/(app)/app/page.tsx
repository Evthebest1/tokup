import { Logo } from "@/components/brand/logo";
import { app } from "@/lib/i18n/app";
import { getLang } from "@/lib/i18n/lang";
import { currentWorkspace } from "@/lib/workspace";

// Placeholder until the dashboard shell (plan step 4).
export default async function AppHome() {
  const t = app[await getLang()];
  const { user, workspace } = await currentWorkspace();
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-surface-100 text-ink">
      <Logo />
      <p data-testid="workspace" className="m-0 text-sm text-ink-muted">
        {workspace.name} · {user.email}
      </p>
      <form action="/auth/sign-out" method="post">
        <button className="text-sm font-semibold text-brand-green hover:underline">{t.signOut}</button>
      </form>
    </main>
  );
}
