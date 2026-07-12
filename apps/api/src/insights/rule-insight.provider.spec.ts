import { describe, expect, it } from "vitest";
import { RuleInsightProvider } from "./rule-insight.provider";
import type { ZoneMetrics } from "./insight.types";

const base: ZoneMetrics = {
  zoneName: "Zone 4",
  zoneNameAr: "المنطقة 4",
  hours: 12040,
  plannedPct: 63,
  verifiedPct: 58,
  plannedDelta: 63,
  verifiedDelta: 58,
  lei: 0.92,
  activePermits: 0,
  openHighObservations: 0,
};

describe("RuleInsightProvider", () => {
  const p = new RuleInsightProvider();

  it("warns when hours run ahead of verified progress (gap ≥ 5)", () => {
    const i = p.forZone(base);
    expect(i.level).toBe("warn");
    expect(i.text).toContain("above verified progress");
  });

  it("escalates to danger on open high-severity observations", () => {
    const i = p.forZone({ ...base, openHighObservations: 2 });
    expect(i.level).toBe("danger");
    expect(i.textAr).toContain("ملاحظة سلامة");
  });

  it("reports ok when on or ahead of plan", () => {
    const i = p.forZone({ ...base, plannedPct: 80, verifiedPct: 81, plannedDelta: 80, verifiedDelta: 81, lei: 1.01 });
    expect(i.level).toBe("ok");
  });

  it("reports info when slightly behind (gap 1-4)", () => {
    const i = p.forZone({ ...base, plannedPct: 60, verifiedPct: 58 });
    expect(i.level).toBe("info");
  });
});
