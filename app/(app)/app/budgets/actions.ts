"use server";

import { revalidatePath } from "next/cache";
import { currentWorkspace } from "@/lib/workspace";

export type SaveState = { ok: boolean; error?: true };

// Creates or updates a budget (id present = update). The workspace always comes
// from the caller's session, and RLS limits writes to their own workspace.
export async function saveBudget(_prev: SaveState, form: FormData): Promise<SaveState> {
  const { supabase, workspace } = await currentWorkspace();
  const id = String(form.get("id") ?? "") || null;
  const name = String(form.get("name") ?? "").trim();
  const scope = String(form.get("scope") ?? "");
  const scopeValue = String(form.get("scope_value") ?? "").trim() || null;
  const unit = String(form.get("unit") ?? "usd");
  const cap = Number(form.get("cap"));
  const sessionCapRaw = String(form.get("session_cap") ?? "").trim();
  const sessionCap = sessionCapRaw === "" ? null : Number(sessionCapRaw);

  const valid =
    name.length >= 1 && name.length <= 80 &&
    ["workspace", "project", "developer"].includes(scope) &&
    (scope === "workspace" || scopeValue) &&
    (unit === "usd" || unit === "tokens") &&
    Number.isFinite(cap) && cap > 0 && cap < 1e12 &&
    (sessionCap == null || (Number.isFinite(sessionCap) && sessionCap > 0 && sessionCap < 1e9));
  if (!valid) return { ok: false, error: true };

  const row = {
    workspace_id: workspace.id,
    name,
    scope,
    scope_value: scope === "workspace" ? null : scopeValue,
    cap_usd: unit === "usd" ? Math.round(cap * 100) / 100 : null,
    cap_tokens: unit === "tokens" ? Math.round(cap) : null,
    session_cap_usd: sessionCap == null ? null : Math.round(sessionCap * 100) / 100,
  };
  const { error } = id
    ? await supabase.from("budgets").update(row).eq("id", id).eq("workspace_id", workspace.id)
    : await supabase.from("budgets").insert(row);
  if (error) return { ok: false, error: true };
  revalidatePath("/app", "layout");
  return { ok: true };
}

export async function deleteBudget(id: string) {
  const { supabase, workspace } = await currentWorkspace();
  await supabase.from("budgets").delete().eq("id", id).eq("workspace_id", workspace.id);
  revalidatePath("/app", "layout");
}
