// One-click apply, v1 = "snippet + verify" (agreed decision): Tokup shows the
// exact settings change, the admin applies it and confirms, and Tokup marks it
// applied only once telemetry shows the change took effect. Pure helpers here;
// the I/O lives in lib/diagnostics.ts and the Diagnostics actions.
import { normalizeModelId } from "@/lib/catalog";

export type RouteModelPayload = {
  kind: "route_model";
  tool?: "claude_code" | "codex"; // absent on fixes recorded before Codex = claude_code
  project: string | null; // null = untagged usage → developer's user settings
  fromModel: string;
  toModel: string;
  file: string; // where the snippet goes
  snippet: string;
};

export function routeModelPayload(params: Record<string, unknown>): RouteModelPayload {
  const toModel = String(params.suggestedModel);
  if (params.tool === "codex") {
    // Codex sessions carry no project, and a repo's .codex/config.toml only
    // loads for trusted projects: the user-level file is the reliable lever.
    return {
      kind: "route_model",
      tool: "codex",
      project: null,
      fromModel: String(params.model),
      toModel,
      file: "~/.codex/config.toml",
      snippet: `model = "${toModel}"`,
    };
  }
  const project = typeof params.project === "string" ? params.project : null;
  return {
    kind: "route_model",
    tool: "claude_code",
    project,
    fromModel: String(params.model),
    toModel,
    // Project settings are committed with the repo, so the whole team gets the
    // change. Untagged usage has no repo to target: user settings instead.
    file: project ? ".claude/settings.json (in the project's repository)" : "~/.claude/settings.json",
    snippet: JSON.stringify({ model: toModel }, null, 2),
  };
}

// The fix has taken effect once the targeted usage (same project; untagged =
// untagged) shows a request on the suggested model after it was applied.
export function routeModelVerified(
  payload: RouteModelPayload,
  appliedAt: string,
  requests: { ts: string; model: string; project: string | null }[],
) {
  return requests.some(
    (r) => r.ts > appliedAt && (r.project ?? null) === payload.project && normalizeModelId(r.model) === payload.toModel,
  );
}

// Savings from verified fixes, counted from verification (or the month start,
// if later) until now — or until reverted. An estimate built on the finding's
// weekly figure, and labeled as one in the UI.
export function estimatedSavings(
  fixes: { verified_at: string | null; reverted_at: string | null; est_weekly_savings_usd: number | null }[],
  monthStart: Date,
  now: Date,
) {
  return fixes.reduce((sum, f) => {
    if (!f.verified_at) return sum;
    const from = Math.max(Date.parse(f.verified_at), monthStart.getTime());
    const to = f.reverted_at ? Math.min(Date.parse(f.reverted_at), now.getTime()) : now.getTime();
    const days = Math.max(0, (to - from) / 86_400_000);
    return sum + (Number(f.est_weekly_savings_usd ?? 0) * days) / 7;
  }, 0);
}
