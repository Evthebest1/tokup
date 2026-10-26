import { describe, expect, it } from "vitest";
import { computeRoi } from "@/lib/roi";

describe("computeRoi", () => {
  it("estimates from team size 20", () => {
    const r = computeRoi({ mode: "estimate", teamSize: 20, customSpend: "", timeframe: "month" });
    expect(r.spend).toBe("$715");
    expect(r.monthly).toBe("$179");
    expect(r.annual).toBe("$2,145");
  });

  it("converts a custom yearly spend to monthly", () => {
    const r = computeRoi({ mode: "custom", teamSize: 20, customSpend: "12000", timeframe: "year" });
    expect(r.spend).toBe("$1,000");
    expect(r.monthly).toBe("$250");
  });

  it("falls back to the estimate when custom spend is empty or <= 0", () => {
    const est = computeRoi({ mode: "estimate", teamSize: 37, customSpend: "", timeframe: "month" });
    for (const customSpend of ["", "0", "-5", "abc"]) {
      const r = computeRoi({ mode: "custom", teamSize: 37, customSpend, timeframe: "month" });
      expect(r.spend).toBe(est.spend);
      expect(r.asisPath).toBe(est.asisPath);
    }
  });

  it("builds 12-point paths and a closed area", () => {
    const r = computeRoi({ mode: "estimate", teamSize: 20, customSpend: "", timeframe: "month" });
    expect(r.asisPath.split(" L ")).toHaveLength(12);
    expect(r.asisPath.startsWith("M 6.0,")).toBe(true);
    expect(r.asisPath.endsWith("274.0,8.0")).toBe(true);
    expect(r.areaPath.endsWith(" Z")).toBe(true);
  });
});
