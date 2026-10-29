import { TUNING } from "./thresholds";
import type { RuleContext } from "./types";

// Per-account floor multipliers learned from what the account did with past
// findings (last TUNING.lookbackDays): a rule it keeps dismissing and never
// applies speaks up less (×2, then ×4). Any applied fix resets it to ×1.
export function tuningFrom(rows: { rule_id: string; status: string }[]): NonNullable<RuleContext["tuning"]> {
  const stats = new Map<string, { dismissed: number; applied: number }>();
  for (const r of rows) {
    const s = stats.get(r.rule_id) ?? { dismissed: 0, applied: 0 };
    if (r.status === "dismissed") s.dismissed += 1;
    if (r.status === "applied" || r.status === "pending_verification") s.applied += 1;
    stats.set(r.rule_id, s);
  }
  const out: Record<string, number> = {};
  for (const [rule, s] of stats) {
    if (s.applied > 0 || s.dismissed < TUNING.dismissalsToRaise) continue;
    out[rule] = s.dismissed >= 2 * TUNING.dismissalsToRaise ? 4 : 2;
  }
  return out;
}
