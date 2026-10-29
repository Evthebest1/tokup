import { cacheSpike } from "./cache-spike";
import { contextResend } from "./context-resend";
import { learnedRouting } from "./learned-routing";
import { outlierTask } from "./outlier";
import { oversizedModel } from "./oversized-model";
import { staleSession } from "./stale-session";
import type { Finding, RuleContext } from "./types";

// The curated v1 rule set (spec §9), plus rules learned from the account's
// own history (addendum §2). Order matters only for the outlier rule,
// which skips sessions another rule already explains.
export function runRules(ctx: RuleContext): Finding[] {
  const oversized = oversizedModel(ctx);
  const found = [
    ...staleSession(ctx), ...contextResend(ctx), ...cacheSpike(ctx), ...oversized,
    ...learnedRouting(ctx, new Set(oversized.map((f) => f.subjectId))),
  ];
  const explained = new Set(found.filter((f) => f.subjectType === "session").map((f) => f.subjectId));
  return [...found, ...outlierTask(ctx, explained)];
}

export type { Finding, RuleContext } from "./types";
