import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { userClient } from "@/lib/supabase/server";

// The signed-in admin and their workspace, created on first visit.
// cache(): layout and page share one lookup per request.
export const currentWorkspace = cache(async () => {
  const supabase = await userClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/sign-in");

  const { data: id, error } = await supabase.rpc("ensure_workspace", { default_name: "My workspace" });
  if (error) throw new Error(`ensure_workspace failed: ${error.message}`);
  const { data: workspace, error: wsError } = await supabase
    .from("workspaces")
    .select("id, name, billing_mode, diagnostics_ran_at, aggregate_opt_out, plan, subscription_status, payment_failed_at")
    .eq("id", id)
    .single();
  if (wsError) throw new Error(`workspace lookup failed: ${wsError.message}`);
  return { supabase, user, workspace };
});
