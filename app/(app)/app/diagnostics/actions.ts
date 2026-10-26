"use server";

import { revalidatePath } from "next/cache";
import { currentWorkspace } from "@/lib/workspace";

export async function dismissFinding(id: string) {
  const { supabase, workspace } = await currentWorkspace();
  // RLS limits this to the caller's workspace; the explicit filter keeps intent obvious.
  await supabase
    .from("findings")
    .update({ status: "dismissed", updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("workspace_id", workspace.id)
    .eq("status", "open");
  revalidatePath("/app", "layout");
}
