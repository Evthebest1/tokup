import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

// Permanently deletes a user and every workspace they're the only member of
// (each cascades to its telemetry, findings, budgets and ingest tokens).
// Takes the service client: auth users can only be deleted with the service role.
export async function deleteAccount(admin: SupabaseClient, userId: string): Promise<boolean> {
  const { data: mine, error } = await admin.from("members").select("workspace_id").eq("user_id", userId);
  if (error) return false;
  for (const { workspace_id } of mine) {
    const { count, error: countError } = await admin
      .from("members")
      .select("*", { count: "exact", head: true })
      .eq("workspace_id", workspace_id);
    if (countError) return false;
    // ponytail: v1 workspaces have one admin; shared workspaces are left to the remaining members.
    if (count === 1 && (await admin.from("workspaces").delete().eq("id", workspace_id)).error) return false;
  }
  return !(await admin.auth.admin.deleteUser(userId)).error;
}
