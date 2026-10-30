"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { deleteAccount as deleteUserAndData } from "@/lib/account";
import { hashToken, newIngestToken } from "@/lib/ingest/store";
import { serviceClient } from "@/lib/supabase/service";
import { currentWorkspace } from "@/lib/workspace";

// Every action resolves the caller's workspace from their session first, so a
// request can only ever touch the signed-in admin's own workspace.

// Tokens are named and independent: creating one never touches the others, so
// adding a device or tool can't disconnect an existing one.
export async function createIngestToken(form: FormData): Promise<{ id: string; token: string } | { error: "name" | "failed" }> {
  const { workspace } = await currentWorkspace();
  const label = String(form.get("label") ?? "").trim();
  if (label.length < 1 || label.length > 60) return { error: "name" };
  const token = newIngestToken();
  // ingest_tokens has no client-side access by design.
  const { data, error } = await serviceClient()
    .from("ingest_tokens")
    .insert({ workspace_id: workspace.id, token_hash: hashToken(token), label })
    .select("id")
    .single();
  if (error) return { error: "failed" };
  revalidatePath("/app/settings");
  return { id: data.id, token };
}

export async function revokeIngestToken(id: string): Promise<{ ok: boolean }> {
  const { workspace } = await currentWorkspace();
  const { error } = await serviceClient()
    .from("ingest_tokens")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", id)
    .eq("workspace_id", workspace.id) // never another workspace's token
    .is("revoked_at", null);
  if (error) return { ok: false };
  revalidatePath("/app/settings");
  return { ok: true };
}

export async function updateWorkspace(form: FormData): Promise<{ ok: boolean }> {
  const { supabase, workspace } = await currentWorkspace();
  const name = String(form.get("name") ?? "").trim();
  const billing = String(form.get("billing_mode") ?? "");
  const patch: Record<string, string | boolean> = {};
  if (form.has("name")) {
    if (name.length < 1 || name.length > 80) return { ok: false };
    patch.name = name;
  }
  if (form.has("billing_mode")) {
    if (billing !== "api" && billing !== "subscription") return { ok: false };
    patch.billing_mode = billing;
  }
  // An unchecked box isn't submitted, so the form marks that the field was shown.
  if (form.has("aggregate_shown")) patch.aggregate_opt_out = form.get("aggregate_opt_out") === "on";
  const { error } = await supabase.from("workspaces").update(patch).eq("id", workspace.id);
  if (error) return { ok: false };
  revalidatePath("/app", "layout");
  return { ok: true };
}

// The typed email is re-checked here, not just in the dialog.
export async function deleteAccount(form: FormData): Promise<{ error: "mismatch" | "failed" }> {
  const { supabase, user } = await currentWorkspace();
  const typed = String(form.get("confirm") ?? "").trim().toLowerCase();
  if (!user.email || typed !== user.email.toLowerCase()) return { error: "mismatch" };
  if (!(await deleteUserAndData(serviceClient(), user.id))) return { error: "failed" };
  await supabase.auth.signOut({ scope: "local" }); // clears the now-orphaned session cookies
  redirect("/");
}
