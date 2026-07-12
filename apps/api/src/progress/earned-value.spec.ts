import { describe, expect, it } from "vitest";
import { periodBounds, zoneDeltas } from "./earned-value";
import type { ProgressEntry } from "@prisma/client";

function entry(date: string, plannedPct: number, verifiedPct: number): ProgressEntry {
  return { date: new Date(date), plannedPct, verifiedPct } as ProgressEntry;
}

describe("earned-value", () => {
  it("parses YYYY-MM into month bounds", () => {
    const { start, end } = periodBounds("2026-06");
    expect(start.toISOString()).toBe("2026-06-01T00:00:00.000Z");
    expect(end.getUTCMonth()).toBe(5); // June
    expect(end.getUTCDate()).toBe(30);
  });

  it("rejects a malformed period", () => {
    expect(() => periodBounds("2026-13")).toThrow();
  });

  it("computes deltas and LEI from a baseline + in-period entry", () => {
    const bounds = periodBounds("2026-06");
    const d = zoneDeltas(
      [entry("2026-05-31", 0, 0), entry("2026-06-30", 63, 58)],
      bounds,
    );
    expect(d.plannedEnd).toBe(63);
    expect(d.verifiedEnd).toBe(58);
    expect(d.plannedDelta).toBe(63);
    expect(d.verifiedDelta).toBe(58);
    expect(d.lei).toBeCloseTo(0.92, 2); // 58/63
  });

  it("returns null LEI when there is no planned movement", () => {
    const bounds = periodBounds("2026-06");
    const d = zoneDeltas([entry("2026-06-10", 50, 50)], bounds);
    // no baseline before period, planned start 0 → planned delta 50, lei defined
    expect(d.plannedDelta).toBe(50);
    const flat = zoneDeltas(
      [entry("2026-05-01", 40, 40), entry("2026-06-10", 40, 42)],
      bounds,
    );
    expect(flat.plannedDelta).toBe(0);
    expect(flat.lei).toBeNull();
  });
});
