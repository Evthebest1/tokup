import { expect, test } from "vitest";
import { estimatedSavings, routeModelPayload, routeModelVerified } from "@/lib/apply";

const params = { project: "lint-bot", sessions: 4, model: "claude-opus-5-5", suggestedModel: "claude-sonnet-5-5" };

test("payload targets the project's repo settings, or user settings when untagged", () => {
  const p = routeModelPayload(params);
  expect(p).toMatchObject({ kind: "route_model", project: "lint-bot", fromModel: "claude-opus-5-5", toModel: "claude-sonnet-5-5" });
  expect(JSON.parse(p.snippet)).toEqual({ model: "claude-sonnet-5-5" });
  expect(p.file).toMatch(/^\.claude\/settings\.json/);
  expect(routeModelPayload({ ...params, project: null }).file).toBe("~/.claude/settings.json");
});

test("verified only by a later request, in the same project, on the suggested model", () => {
  const p = routeModelPayload(params);
  const at = "2026-10-26T10:00:00.000Z";
  const req = (ts: string, model: string, project: string | null = "lint-bot") => ({ ts, model, project });
  expect(routeModelVerified(p, at, [req("2026-10-26T09:00:00.000Z", "claude-sonnet-5-5")])).toBe(false); // before
  expect(routeModelVerified(p, at, [req("2026-10-26T11:00:00.000Z", "claude-opus-5-5")])).toBe(false); // still Opus
  expect(routeModelVerified(p, at, [req("2026-10-26T11:00:00.000Z", "claude-sonnet-5-5", "growth")])).toBe(false); // other project
  expect(routeModelVerified(p, at, [req("2026-10-26T11:00:00.000Z", "claude-sonnet-5-5")])).toBe(true);
});

test("estimated savings accrue from verification (or month start) until now or the revert", () => {
  const monthStart = new Date("2026-10-01T00:00:00Z");
  const now = new Date("2026-10-15T00:00:00Z");
  expect(
    estimatedSavings(
      [
        { verified_at: "2026-10-08T00:00:00Z", reverted_at: null, est_weekly_savings_usd: 70 }, // 1 week → $70
        { verified_at: "2026-09-01T00:00:00Z", reverted_at: null, est_weekly_savings_usd: 7 }, // from Oct 1: 2 weeks → $14
        { verified_at: null, reverted_at: null, est_weekly_savings_usd: 1000 }, // pending: nothing
        { verified_at: "2026-10-01T00:00:00Z", reverted_at: "2026-10-08T00:00:00Z", est_weekly_savings_usd: 35 }, // ran 1 week → $35
      ],
      monthStart,
      now,
    ),
  ).toBeCloseTo(70 + 14 + 35, 6);
});
