import { describe, expect, it } from "vitest";
import { alertsDue } from "@/lib/alerts-due";

const view = (spent: number, asIs: number, cap = 100, thresholds: (number | string)[] = [0.8, 1]) => ({
  budget: { alert_thresholds: thresholds },
  forecast: { spent, asIs },
  cap,
  window: { start: new Date(Date.UTC(2026, 9, 1)) },
});

describe("alertsDue", () => {
  it("nothing below every threshold and on track", () => {
    expect(alertsDue(view(50, 90))).toEqual([]);
  });
  it("forecast warning while under the cap", () => {
    expect(alertsDue(view(50, 130))).toEqual([{ kind: "forecast", period: "forecast:2026-10", threshold: 1 }]);
  });
  it("80% threshold plus forecast", () => {
    expect(alertsDue(view(85, 120))).toEqual([
      { kind: "threshold", period: "2026-10", threshold: 0.8 },
      { kind: "forecast", period: "forecast:2026-10", threshold: 1 },
    ]);
  });
  it("only the highest crossed threshold, no forecast once over", () => {
    expect(alertsDue(view(110, 200))).toEqual([{ kind: "threshold", period: "2026-10", threshold: 1 }]);
  });
  it("Postgres numeric[] arrives as strings", () => {
    expect(alertsDue(view(85, 90, 100, ["0.8", "1.0"]))).toEqual([{ kind: "threshold", period: "2026-10", threshold: 0.8 }]);
  });
  it("zero cap never alerts", () => {
    expect(alertsDue(view(10, 10, 0))).toEqual([]);
  });
});
