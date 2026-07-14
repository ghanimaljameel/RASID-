import { describe, expect, it } from "vitest";
import { buildDocx } from "./report.docx";
import type { ReportModel } from "./report.model";

const model: ReportModel = {
  project: { name: "Package 2", nameAr: "الحزمة 2", code: "KGD-P2" },
  period: "2026-06",
  generatedAt: new Date().toISOString(),
  glance: {
    workersOnSite: 1247,
    totalManHours: 33432,
    verifiedPct: 66,
    plannedPct: 67,
    openSafetyItems: 8,
    avgResponseSeconds: 100,
    documents: 214,
    openRfis: 3,
  },
  workforce: {
    byZone: [{ name: "Zone 4", headcount: 1505, manHours: 12040 }],
    totalManHours: 33432,
  },
  progress: [{ name: "Zone 4", nameAr: "المنطقة 4", verifiedPct: 58, plannedPct: 63 }],
  earnedValue: {
    zones: [
      {
        name: "Zone 4",
        nameAr: "المنطقة 4",
        hours: 12040,
        plannedPct: 63,
        verifiedPct: 58,
        lei: 0.92,
        insight: { level: "warn", text: "hours above verified progress", textAr: "..." },
      },
    ],
    totalHours: 33432,
  },
  hse: {
    observations: { total: 41, closed: 34, open: 7 },
    incidents: 1,
    sos: { count: 1, avgResponseSeconds: 100 },
    notableEvents: ["SOS resolved (100s response)"],
    openHighItems: ["OBS-0035: worker at height"],
  },
  quality: {
    documentsTotal: 214,
    documentsApproved: 180,
    documentsInReview: 24,
    rfis: { open: 3, overdue: 3, answered: 1 },
  },
  recommendations: ["Zone 4: labour efficiency 0.92 below target."],
  lookAhead: ["Pour slab L3."],
};

describe("buildDocx", () => {
  it("produces a valid .docx (zip) with content", async () => {
    const buf = await buildDocx(model);
    expect(buf.length).toBeGreaterThan(3000);
    // .docx is a ZIP — starts with the "PK" local file header signature.
    expect(buf[0]).toBe(0x50);
    expect(buf[1]).toBe(0x4b);
  });
});
