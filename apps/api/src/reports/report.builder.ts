import { Inject, Injectable } from "@nestjs/common";
import {
  DocumentStatus,
  ObservationStatus,
  PermitStatus,
  RfiStatus,
  Severity,
  SosStatus,
} from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { INSIGHT_PROVIDER, type InsightProvider } from "../insights/insight.types";
import { periodBounds, zoneDeltas } from "../progress/earned-value";
import type { ReportModel } from "./report.model";

/**
 * Assembles the monthly ReportModel entirely from the database for a period
 * (spec §8.5 — nothing hand-entered).
 */
@Injectable()
export class ReportBuilder {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(INSIGHT_PROVIDER) private readonly insights: InsightProvider,
  ) {}

  async build(
    projectId: string,
    period: string,
    lookAhead: string[] = [],
  ): Promise<ReportModel> {
    const bounds = periodBounds(period);
    const project = await this.prisma.db.project.findUniqueOrThrow({
      where: { id: projectId },
    });
    const shift = project.workingHoursPerShift;

    const [zones, progressEntries, attRows, permitRows, obsAll, incidents, sos, docs, rfis] =
      await Promise.all([
        this.prisma.db.zone.findMany({ where: { projectId }, orderBy: { sortOrder: "asc" } }),
        this.prisma.db.progressEntry.findMany({ where: { projectId } }),
        this.prisma.db.attendance.groupBy({
          by: ["zoneId"],
          where: { projectId, date: { gte: bounds.start, lte: bounds.end } },
          _sum: { headcount: true },
        }),
        this.prisma.db.permit.groupBy({
          by: ["zoneId"],
          where: { projectId, status: PermitStatus.ACTIVE },
          _count: { _all: true },
        }),
        this.prisma.db.observation.findMany({ where: { projectId } }),
        this.prisma.db.incident.findMany({ where: { projectId } }),
        this.prisma.db.sosAlert.findMany({ where: { projectId } }),
        this.prisma.db.document.findMany({ where: { projectId }, select: { status: true } }),
        this.prisma.db.rfi.findMany({ where: { projectId } }),
      ]);

    const hoursByZone = new Map(attRows.map((r) => [r.zoneId, (r._sum.headcount ?? 0) * shift]));
    const activeByZone = new Map(permitRows.map((r) => [r.zoneId, r._count._all]));
    const highOpenByZone = new Map<string, number>();
    for (const o of obsAll) {
      if (o.status !== ObservationStatus.CLOSED && o.severity === Severity.HIGH) {
        highOpenByZone.set(o.zoneId, (highOpenByZone.get(o.zoneId) ?? 0) + 1);
      }
    }

    const zoneEV = zones.map((z) => {
      const d = zoneDeltas(progressEntries.filter((e) => e.zoneId === z.id), bounds);
      const hours = hoursByZone.get(z.id) ?? 0;
      const metrics = {
        zoneName: z.name,
        zoneNameAr: z.nameAr,
        hours,
        plannedPct: d.plannedEnd,
        verifiedPct: d.verifiedEnd,
        plannedDelta: d.plannedDelta,
        verifiedDelta: d.verifiedDelta,
        lei: d.lei,
        activePermits: activeByZone.get(z.id) ?? 0,
        openHighObservations: highOpenByZone.get(z.id) ?? 0,
      };
      return {
        name: z.name,
        nameAr: z.nameAr,
        hours,
        plannedPct: d.plannedEnd,
        verifiedPct: d.verifiedEnd,
        lei: d.lei,
        insight: this.insights.forZone(metrics),
      };
    });

    const totalHours = zoneEV.reduce((s, z) => s + z.hours, 0);
    const totalHeadcount = attRows.reduce((s, r) => s + (r._sum.headcount ?? 0), 0);
    const avg = (pick: (z: { plannedPct: number; verifiedPct: number }) => number) =>
      zoneEV.length ? Math.round(zoneEV.reduce((s, z) => s + pick(z), 0) / zoneEV.length) : 0;
    const verifiedPct = avg((z) => z.verifiedPct);
    const plannedPct = avg((z) => z.plannedPct);

    const workersOnSite = await this.workersToday(projectId);

    const obsClosed = obsAll.filter((o) => o.status === ObservationStatus.CLOSED).length;
    const obsOpen = obsAll.length - obsClosed;
    const sosWithResp = sos.filter((s) => s.responseSeconds != null);
    const avgResp = sosWithResp.length
      ? Math.round(sosWithResp.reduce((s, x) => s + (x.responseSeconds ?? 0), 0) / sosWithResp.length)
      : null;
    const openHighItems = obsAll
      .filter((o) => o.status !== ObservationStatus.CLOSED && o.severity === Severity.HIGH)
      .slice(0, 8)
      .map((o) => `${o.number}: ${o.description ?? o.type}`);
    const notableEvents = [
      ...sos.slice(0, 3).map((s) => `SOS ${s.status.toLowerCase()} (${s.responseSeconds ?? "—"}s response)`),
      ...incidents.slice(0, 3).map((i) => `Incident ${i.type}: ${i.description}`),
    ];

    const docsApproved = docs.filter((d) => d.status === DocumentStatus.APPROVED).length;
    const docsInReview = docs.filter((d) => d.status === DocumentStatus.IN_REVIEW).length;
    const now = new Date();
    const rfiOpen = rfis.filter((r) => r.status === RfiStatus.OPEN).length;
    const rfiOverdue = rfis.filter((r) => r.status === RfiStatus.OPEN && r.dueAt && r.dueAt < now).length;
    const rfiAnswered = rfis.filter((r) => r.status === RfiStatus.ANSWERED).length;
    const activeSos = sos.filter((s) => s.status === SosStatus.ACTIVE).length;
    const openSafetyItems = obsOpen + incidents.filter((i) => i.status !== "CLOSED").length + activeSos;

    return {
      project: { name: project.name, nameAr: project.nameAr, code: project.code },
      period,
      generatedAt: new Date().toISOString(),
      glance: {
        workersOnSite,
        totalManHours: totalHours,
        verifiedPct,
        plannedPct,
        openSafetyItems,
        avgResponseSeconds: avgResp,
        documents: docs.length,
        openRfis: rfiOpen,
      },
      workforce: {
        byZone: zones.map((z) => ({
          name: z.name,
          headcount: (hoursByZone.get(z.id) ?? 0) / shift,
          manHours: hoursByZone.get(z.id) ?? 0,
        })),
        totalManHours: totalHeadcount * shift,
      },
      progress: zoneEV.map((z) => ({ name: z.name, nameAr: z.nameAr, verifiedPct: z.verifiedPct, plannedPct: z.plannedPct })),
      earnedValue: { zones: zoneEV, totalHours },
      hse: {
        observations: { total: obsAll.length, closed: obsClosed, open: obsOpen },
        incidents: incidents.length,
        sos: { count: sos.length, avgResponseSeconds: avgResp },
        notableEvents,
        openHighItems,
      },
      quality: {
        documentsTotal: docs.length,
        documentsApproved: docsApproved,
        documentsInReview: docsInReview,
        rfis: { open: rfiOpen, overdue: rfiOverdue, answered: rfiAnswered },
      },
      recommendations: this.recommendations(zoneEV, rfiOverdue, openHighItems.length, verifiedPct, plannedPct),
      lookAhead: lookAhead.length ? lookAhead : ["Continue per programme; no PM look-ahead notes supplied for this period."],
    };
  }

  private async workersToday(projectId: string): Promise<number> {
    const now = new Date();
    const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const agg = await this.prisma.db.attendance.aggregate({
      where: { projectId, date: today },
      _sum: { headcount: true },
    });
    return agg._sum.headcount ?? 0;
  }

  private recommendations(
    zones: { name: string; lei: number | null }[],
    overdueRfis: number,
    openHigh: number,
    verifiedPct: number,
    plannedPct: number,
  ): string[] {
    const recs: string[] = [];
    for (const z of zones) {
      if (z.lei != null && z.lei < 0.9) {
        recs.push(`${z.name}: labour efficiency ${z.lei.toFixed(2)} below target — review resourcing and sequencing.`);
      }
    }
    if (openHigh > 0) recs.push(`Close ${openHigh} open high-severity safety item(s) before month end.`);
    if (overdueRfis > 0) recs.push(`Expedite ${overdueRfis} overdue RFI(s) to avoid programme impact.`);
    if (verifiedPct < plannedPct) recs.push(`Overall verified progress is ${plannedPct - verifiedPct} point(s) behind plan.`);
    if (recs.length === 0) recs.push("Performance on track; maintain current controls.");
    return recs;
  }
}
