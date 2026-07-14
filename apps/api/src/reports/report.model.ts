import type { Insight } from "../insights/insight.types";

export interface ReportZoneEV {
  name: string;
  nameAr: string;
  hours: number;
  plannedPct: number;
  verifiedPct: number;
  lei: number | null;
  insight: Insight;
}

export interface ReportModel {
  project: { name: string; nameAr: string; code: string };
  period: string;
  generatedAt: string;

  glance: {
    workersOnSite: number;
    totalManHours: number;
    verifiedPct: number;
    plannedPct: number;
    openSafetyItems: number;
    avgResponseSeconds: number | null;
    documents: number;
    openRfis: number;
  };
  workforce: { byZone: { name: string; headcount: number; manHours: number }[]; totalManHours: number };
  progress: { name: string; nameAr: string; verifiedPct: number; plannedPct: number }[];
  earnedValue: { zones: ReportZoneEV[]; totalHours: number };
  hse: {
    observations: { total: number; closed: number; open: number };
    incidents: number;
    sos: { count: number; avgResponseSeconds: number | null };
    notableEvents: string[];
    openHighItems: string[];
  };
  quality: {
    documentsTotal: number;
    documentsApproved: number;
    documentsInReview: number;
    rfis: { open: number; overdue: number; answered: number };
  };
  recommendations: string[];
  lookAhead: string[];
}
