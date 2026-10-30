"use server";

import { revalidatePath } from "next/cache";
import { routeModelPayload } from "@/lib/apply";
import { entitled } from "@/lib/billing";
import { currentWorkspace } from "@/lib/workspace";

// Every action resolves the workspace from the caller's session; RLS limits
// reads and writes to that workspace too.

export async function dismissFinding(id: string) {
  const { supabase, workspace } = await currentWorkspace();
  await supabase
    .from("findings")
    .update({ status: "dismissed", updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("workspace_id", workspace.id)
    .eq("status", "open");
  revalidatePath("/app", "layout");
}

// The admin confirms they've made the settings change. It's logged (who, when,
// exactly what) and stays "pending" until telemetry verifies it.
export async function applyFix(id: string) {
  const { supabase, user, workspace } = await currentWorkspace();
  const { data: billing } = await supabase.from("workspaces").select("plan, subscription_status").eq("id", workspace.id).single();
  if (!entitled(billing, "model_routing")) return; // model routing (the only applicable fix) is a paid feature
  const { data: f } = await supabase
    .from("findings")
    .select("id, rule_id, params, fix_kind, status")
    .eq("id", id)
    .eq("workspace_id", workspace.id)
    .maybeSingle();
  // Only mechanical fixes can be applied; v1 has one: model routing (oversized_model = its pre-merge id).
  if (!f || f.fix_kind !== "apply" || f.status !== "open" || !["model_routing", "oversized_model"].includes(f.rule_id)) return;

  const { error } = await supabase.from("applied_actions").insert({
    workspace_id: workspace.id,
    finding_id: f.id,
    action: "route_model",
    payload: routeModelPayload(f.params),
    applied_by: user.id,
  });
  if (error) return;
  await supabase.from("findings").update({ status: "pending_verification", updated_at: new Date().toISOString() }).eq("id", f.id);
  revalidatePath("/app", "layout");
}

// Reverting is recorded, not deleted: the audit log keeps the full history.
export async function revertFix(id: string) {
  const { supabase, workspace } = await currentWorkspace();
  const now = new Date().toISOString();
  await supabase
    .from("applied_actions")
    .update({ reverted_at: now })
    .eq("finding_id", id)
    .eq("workspace_id", workspace.id)
    .is("reverted_at", null);
  await supabase
    .from("findings")
    .update({ status: "open", updated_at: now })
    .eq("id", id)
    .eq("workspace_id", workspace.id)
    .in("status", ["pending_verification", "applied"]);
  revalidatePath("/app", "layout");
}
