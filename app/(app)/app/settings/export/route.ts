import { NextResponse } from "next/server";
import { serviceClient } from "@/lib/supabase/service";
import { currentWorkspace } from "@/lib/workspace";

// GDPR access/portability: everything Tokup holds about the caller's workspace,
// as one JSON download. Reads go through the caller's session (RLS), except
// ingest token metadata, which clients can't read; the hash is never exported.
const PAGE = 1000;

export async function GET() {
  const { supabase: db, user, workspace } = await currentWorkspace();
  const ws = workspace.id;

  const all = async (table: string, column = "workspace_id") => {
    const rows: Record<string, unknown>[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await db.from(table).select("*").eq(column, ws).range(from, from + PAGE - 1);
      if (error) throw new Error(`${table}: ${error.message}`);
      rows.push(...data);
      if (data.length < PAGE) return rows;
    }
  };

  const budgets = await all("budgets");
  const [ws_row, developers, sessions, api_requests, tool_events, daily_usage, findings, applied_actions, integrations, tokens, alerts] =
    await Promise.all([
      db.from("workspaces").select("*").eq("id", ws).single(),
      all("developers"),
      all("sessions"),
      all("api_requests"),
      all("tool_events"),
      all("daily_usage"),
      all("findings"),
      all("applied_actions"),
      db.from("integrations").select("kind, status, last_event_at, last_error").eq("workspace_id", ws),
      serviceClient().from("ingest_tokens").select("label, created_at, last_used_at, revoked_at").eq("workspace_id", ws),
      budgets.length ? db.from("budget_alerts").select("*").in("budget_id", budgets.map((b) => b.id)) : { data: [] },
    ]);

  const body = {
    exported_at: new Date().toISOString(),
    account: {
      id: user.id,
      email: user.email,
      created_at: user.created_at,
      last_sign_in_at: user.last_sign_in_at,
      sign_in_methods: user.app_metadata.providers ?? [user.app_metadata.provider],
      profile: user.user_metadata,
    },
    workspace: ws_row.data,
    integrations: integrations.data,
    ingest_tokens: tokens.data,
    developers,
    sessions,
    api_requests,
    tool_events,
    daily_usage,
    findings,
    applied_actions,
    budgets,
    budget_alerts: alerts.data,
  };

  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="tokup-export-${date}.json"`,
      "cache-control": "no-store",
    },
  });
}
