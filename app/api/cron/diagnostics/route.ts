import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { checkBudgetAlerts } from "@/lib/alerts";
import { runDiagnostics } from "@/lib/diagnostics";
import { LOOKBACK_DAYS } from "@/lib/rules/thresholds";
import { serviceClient } from "@/lib/supabase/service";

// Daily safety net (vercel.json → crons): re-runs Diagnose for every workspace
// that sent telemetry in the lookback window, so findings stay current even
// when nobody opens the dashboard. Vercel sends `Authorization: Bearer $CRON_SECRET`.
export const maxDuration = 300;

function authorized(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const got = req.headers.get("authorization") ?? "";
  const want = `Bearer ${secret}`;
  return !!secret && got.length === want.length && timingSafeEqual(Buffer.from(got), Buffer.from(want));
}

export async function GET(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const since = new Date(Date.now() - LOOKBACK_DAYS * 86_400_000).toISOString();
  const { data, error } = await serviceClient()
    .from("integrations")
    .select("workspace_id")
    .eq("kind", "claude_code_otel")
    .gte("last_event_at", since);
  if (error) return NextResponse.json({ error: "lookup failed" }, { status: 500 });

  const results = [];
  for (const { workspace_id } of data ?? []) {
    try {
      const findings = await runDiagnostics(workspace_id);
      // Fresh findings first, so alert emails quote the current "if fixed" forecast.
      results.push({ workspace_id, findings, alerts: await checkBudgetAlerts(workspace_id) });
    } catch (e) {
      console.error("cron runDiagnostics failed", { workspace_id, message: (e as Error).message });
      results.push({ workspace_id, error: true });
    }
  }
  return NextResponse.json({ ran: results.length, results });
}
