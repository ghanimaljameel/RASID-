export interface ZoneMetrics {
  zoneName: string;
  zoneNameAr: string;
  hours: number;
  plannedPct: number;
  verifiedPct: number;
  plannedDelta: number;
  verifiedDelta: number;
  lei: number | null;
  activePermits: number;
  openHighObservations: number;
}

export type InsightLevel = "ok" | "info" | "warn" | "danger";

export interface Insight {
  level: InsightLevel;
  text: string;
  textAr: string;
}

/**
 * Rule-based now, LLM-ready later (spec §8.6, §12). A provider turns computed
 * zone metrics into a human insight line.
 */
export interface InsightProvider {
  forZone(m: ZoneMetrics): Insight;
}

export const INSIGHT_PROVIDER = Symbol("INSIGHT_PROVIDER");
