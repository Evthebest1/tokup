import "server-only";
import { Resend } from "resend";
import { readBudgetViews, type BudgetView } from "@/lib/budgets";
import { readOpenFindings } from "@/lib/findings";
import { compact, usd } from "@/lib/format";
import { serviceClient } from "@/lib/supabase/service";
import { alertsDue, type DueAlert } from "@/lib/alerts-due";

const CHECK_EVERY_MS = 15 * 60_000;
const BUDGETS_URL = "https://tokup.dev/app/budgets";

// Called after every ingest batch and by the daily cron. Claims the workspace's
// check slot first, so bursts of telemetry trigger at most one check per 15 min.
export async function maybeCheckBudgetAlerts(ws: string, now = new Date()) {
  const admin = serviceClient();
  const cutoff = new Date(now.getTime() - CHECK_EVERY_MS).toISOString();
  const { data: claimed } = await admin
    .from("workspaces")
    .update({ alerts_checked_at: now.toISOString() })
    .eq("id", ws)
    .or(`alerts_checked_at.is.null,alerts_checked_at.lt.${cutoff}`)
    .select("id");
  if (!claimed?.length) return 0;
  return checkBudgetAlerts(ws, now);
}

export async function checkBudgetAlerts(ws: string, now = new Date()) {
  const admin = serviceClient();
  const views = await readBudgetViews(admin, ws, await readOpenFindings(admin, ws), now);
  const due = views.flatMap((v) => alertsDue(v).map((a) => ({ v, a })));
  if (due.length === 0) return 0;

  // Record first: the primary key makes each (budget, period, threshold) send once,
  // even if two checks race. Only the rows this call inserted get emailed.
  const { data: inserted, error } = await admin
    .from("budget_alerts")
    .upsert(
      due.map(({ v, a }) => ({ budget_id: v.budget.id, period: a.period, threshold: a.threshold })),
      { onConflict: "budget_id,period,threshold", ignoreDuplicates: true },
    )
    .select("budget_id, period, threshold");
  if (error) throw new Error(`budget_alerts: ${error.message}`);
  const fresh = due.filter(({ v, a }) =>
    inserted?.some((r) => r.budget_id === v.budget.id && r.period === a.period && Number(r.threshold) === a.threshold),
  );
  if (fresh.length === 0) return 0;

  const to = await adminEmails(ws);
  let sent = 0;
  for (const { v, a } of fresh) {
    const ok = to.length > 0 && (await send(to, v, a));
    if (ok) sent++;
    // Un-record a failed send so the next check retries it.
    else await admin.from("budget_alerts").delete().match({ budget_id: v.budget.id, period: a.period, threshold: a.threshold });
  }
  return sent;
}

export async function adminEmails(ws: string) {
  const admin = serviceClient();
  const { data } = await admin.from("members").select("user_id").eq("workspace_id", ws);
  const users = await Promise.all((data ?? []).map((m) => admin.auth.admin.getUserById(m.user_id)));
  return users.map((u) => u.data.user?.email).filter((e): e is string => !!e);
}

// ponytail: English-only emails; add the admin's language once it's stored per user.
async function send(to: string[], v: BudgetView, a: DueAlert) {
  const { RESEND_API_KEY, CONTACT_FROM_EMAIL } = process.env;
  if (!RESEND_API_KEY || !CONTACT_FROM_EMAIL) return false;
  const fmt = (n: number) => (v.metric === "usd" ? usd(n) : `${compact(n)} tokens`);
  const f = v.forecast;
  const name = v.budget.name;
  const subject =
    a.kind === "forecast"
      ? `Tokup: "${name}" is on track to exceed its budget`
      : a.threshold >= 1
        ? `Tokup: "${name}" has reached its budget`
        : `Tokup: "${name}" is at ${Math.round(a.threshold * 100)}% of its budget`;
  const text = [
    subject.replace(/^Tokup: /, ""),
    "",
    `Spent this month: ${fmt(f.spent)} of ${fmt(v.cap)} (${Math.round(f.pctUsed * 100)}%)`,
    `Forecast for the month at the current rate: ${fmt(f.asIs)}`,
    ...(v.metric === "usd" && f.ifFixed < f.asIs ? [`Forecast if you apply the open fixes: ${fmt(f.ifFixed)}`] : []),
    "",
    `See the budget and suggested fixes: ${BUDGETS_URL}`,
    "",
    "You receive this because you're an admin of this Tokup workspace.",
  ].join("\n");
  const { error } = await new Resend(RESEND_API_KEY).emails.send({ from: CONTACT_FROM_EMAIL, to, subject, text });
  if (error) console.error("budget alert email failed", { budget: v.budget.id, name: error.name });
  return !error;
}
