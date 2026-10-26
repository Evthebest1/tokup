import { expect, test } from "vitest";
import type { CatalogEntry } from "@/lib/catalog";
import { monthWindow, pctChange, summarize } from "@/lib/usage";

const catalog = [{ model_id: "claude-haiku-4-5", display_name: "Claude Haiku 4.5" }] as CatalogEntry[];

test("summarize zero-fills days and merges model snapshots", () => {
  const s = summarize(
    [
      { day: "2026-10-02", model: "claude-haiku-4-5-20251001", cost_usd: 1.5, tokens: 100, requests: 2, unpriced: 0 },
      { day: "2026-10-02", model: "claude-haiku-4-5", cost_usd: 0.5, tokens: 50, requests: 1, unpriced: 0 },
      { day: "2026-10-26", model: "claude-new-model", cost_usd: 0, tokens: 10, requests: 1, unpriced: 1 },
    ],
    catalog,
    31,
  );
  expect(s.spend).toBe(2);
  expect(s.tokens).toBe(160);
  expect(s.unpriced).toBe(1);
  expect(s.byDay).toHaveLength(31);
  expect(s.byDay[1]).toEqual({ day: 2, cost: 2, tokens: 150 });
  expect(s.byDay[0].cost).toBe(0);
  expect(s.byModel.map((m) => [m.label, m.cost])).toEqual([
    ["Claude Haiku 4.5", 2],
    ["claude-new-model", 0], // unknown model keeps its id, never guessed
  ]);
});

test("monthWindow compares like-for-like spans, clamped to short months", () => {
  const w = monthWindow(new Date("2026-10-26T12:00:00Z"));
  expect(w.start.toISOString()).toBe("2026-10-01T00:00:00.000Z");
  expect(w.prevStart.toISOString()).toBe("2026-09-01T00:00:00.000Z");
  expect(w.prevSameSpanEnd.toISOString()).toBe("2026-09-26T12:00:00.000Z");
  expect([w.daysInMonth, w.dayOfMonth]).toEqual([31, 26]);
  // 31 March → previous span can't run past 1 March.
  expect(monthWindow(new Date("2026-03-31T23:00:00Z")).prevSameSpanEnd.toISOString()).toBe("2026-03-01T00:00:00.000Z");
});

test("pctChange is null without a baseline", () => {
  expect(pctChange(82, 100)).toBeCloseTo(-18);
  expect(pctChange(5, 0)).toBeNull();
});
