import { Sidebar } from "@/components/dashboard/sidebar";
import { ensureFreshDiagnostics } from "@/lib/diagnostics";
import { app } from "@/lib/i18n/app";
import { getLang } from "@/lib/i18n/lang";
import { currentWorkspace } from "@/lib/workspace";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  const { supabase, user, workspace } = await currentWorkspace();
  await ensureFreshDiagnostics(workspace.id, workspace.diagnostics_ran_at);
  const { count } = await supabase
    .from("findings")
    .select("id", { count: "exact", head: true })
    .eq("workspace_id", workspace.id)
    .eq("status", "open");
  return (
    <div className="flex min-h-screen flex-col bg-surface-100 text-ink md:flex-row">
      <Sidebar t={app[lang]} lang={lang} workspaceName={workspace.name} email={user.email ?? ""} openFindings={count ?? 0} />
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
