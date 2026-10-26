import { cacheSpike } from "./cache-spike";
import { contextResend } from "./context-resend";
import { outlierTask } from "./outlier";
import { oversizedModel } from "./oversized-model";
import { staleSession } from "./stale-session";
import type { Finding, RuleContext } from "./types";

// The curated v1 rule set (spec §9). Order matters only for the outlier rule,
// which skips sessions another rule already explains.
export function runRules(ctx: RuleContext): Finding[] {
  const found = [...staleSession(ctx), ...contextResend(ctx), ...cacheSpike(ctx), ...oversizedModel(ctx)];
  const explained = new Set(found.filter((f) => f.subjectType === "session").map((f) => f.subjectId));
  return [...found, ...outlierTask(ctx, explained)];
}

export type { Finding, RuleContext } from "./types";
