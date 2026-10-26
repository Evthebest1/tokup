import { Sidebar } from "@/components/dashboard/sidebar";
import { app } from "@/lib/i18n/app";
import { getLang } from "@/lib/i18n/lang";
import { currentWorkspace } from "@/lib/workspace";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  const { user, workspace } = await currentWorkspace();
  return (
    <div className="flex min-h-screen flex-col bg-surface-100 text-ink md:flex-row">
      <Sidebar t={app[lang]} lang={lang} workspaceName={workspace.name} email={user.email ?? ""} />
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
