import { Injectable } from "@nestjs/common";
import type { Insight, InsightProvider, ZoneMetrics } from "./insight.types";

/**
 * Threshold-based insights (spec §8). Kept behind InsightProvider so a
 * commercial LLM can replace it without touching earned-value logic.
 */
@Injectable()
export class RuleInsightProvider implements InsightProvider {
  forZone(m: ZoneMetrics): Insight {
    const gap = Math.round(m.plannedPct - m.verifiedPct); // + = behind plan

    if (m.openHighObservations > 0) {
      return {
        level: "danger",
        text: `RASID insight: ${m.openHighObservations} open high-severity safety item(s) in ${m.zoneName} — resolve before continuing.`,
        textAr: `رؤية راصد: يوجد ${m.openHighObservations} ملاحظة سلامة عالية الخطورة مفتوحة في ${m.zoneNameAr} — يجب معالجتها.`,
      };
    }

    if (gap >= 5) {
      const pct = m.verifiedPct > 0 ? Math.round((gap / m.verifiedPct) * 100) : gap;
      return {
        level: "warn",
        text: `RASID insight: hours ${pct}% above verified progress in ${m.zoneName} (verified ${m.verifiedPct}% vs planned ${m.plannedPct}%, LEI ${fmt(m.lei)}).`,
        textAr: `رؤية راصد: الساعات أعلى بنسبة ${pct}% من الإنجاز المُتحقّق في ${m.zoneNameAr} (المُتحقّق ${m.verifiedPct}% مقابل المخطط ${m.plannedPct}%، مؤشر الكفاءة ${fmt(m.lei)}).`,
      };
    }

    if (gap > 0) {
      return {
        level: "info",
        text: `RASID insight: ${m.zoneName} is ${gap} point(s) behind plan (LEI ${fmt(m.lei)}).`,
        textAr: `رؤية راصد: ${m.zoneNameAr} متأخرة بمقدار ${gap} نقطة عن الخطة (مؤشر الكفاءة ${fmt(m.lei)}).`,
      };
    }

    return {
      level: "ok",
      text: `RASID insight: ${m.zoneName} is on or ahead of plan (${-gap} pt margin, LEI ${fmt(m.lei)}).`,
      textAr: `رؤية راصد: ${m.zoneNameAr} على الخطة أو متقدمة عليها (بفارق ${-gap} نقطة، مؤشر الكفاءة ${fmt(m.lei)}).`,
    };
  }
}

function fmt(lei: number | null): string {
  return lei == null ? "—" : lei.toFixed(2);
}
