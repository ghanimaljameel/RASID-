import {
  BadRequestException,
  Inject,
  Injectable,
} from "@nestjs/common";
import { ObservationStatus, PermitStatus, Severity } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { ProjectsService } from "../projects/projects.service";
import { assertZoneInProject } from "../common/zone-access";
import { FilesService } from "../files/files.service";
import { INSIGHT_PROVIDER, type InsightProvider } from "../insights/insight.types";
import { PROGRESS_VERIFIER, type ProgressVerifier } from "./progress-verifier";
import type { AuthUser } from "../common/auth-user";
import { CreateProgressDto } from "./dto/progress.dto";
import { periodBounds, zoneDeltas } from "./earned-value";

@Injectable()
export class ProgressService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projects: ProjectsService,
    private readonly files: FilesService,
    @Inject(INSIGHT_PROVIDER) private readonly insights: InsightProvider,
    @Inject(PROGRESS_VERIFIER) private readonly verifier: ProgressVerifier,
  ) {}

  async create(actor: AuthUser, projectId: string, dto: CreateProgressDto) {
    await this.projects.assertAccess(actor, projectId);
    await assertZoneInProject(this.prisma, dto.zoneId, projectId);
    const evidenceIds: string[] = [];
    for (const ev of dto.evidence ?? []) {
      const file = await this.files.register(actor, ev);
      evidenceIds.push(file.id);
    }
    // §12 socket: MANUAL pass-through now; a CV verifier plugs in here later.
    const verified = await this.verifier.verify(dto.zoneId, evidenceIds, dto.verifiedPct);
    return this.prisma.db.progressEntry.create({
      data: {
        projectId,
        zoneId: dto.zoneId,
        date: new Date(dto.date),
        plannedPct: dto.plannedPct,
        verifiedPct: verified.pct,
        method: verified.method,
        enteredById: actor.userId,
        evidencePhotoIds: evidenceIds,
        note: dto.note,
      },
    });
  }

  /** Per-zone planned vs verified series over time (spec §8 Progress). */
  async timeline(actor: AuthUser, projectId: string) {
    await this.projects.assertAccess(actor, projectId);
    const [zones, entries] = await Promise.all([
      this.prisma.db.zone.findMany({
        where: { projectId },
        orderBy: { sortOrder: "asc" },
      }),
      this.prisma.db.progressEntry.findMany({
        where: { projectId },
        orderBy: { date: "asc" },
      }),
    ]);
    return zones.map((z) => ({
      zoneId: z.id,
      name: z.name,
      nameAr: z.nameAr,
      points: entries
        .filter((e) => e.zoneId === z.id)
        .map((e) => ({
          date: e.date,
          plannedPct: e.plannedPct,
          verifiedPct: e.verifiedPct,
        })),
    }));
  }

  /** Earned-value bundle feeding the flagship dashboard section (spec §6/§8). */
  async earnedValue(actor: AuthUser, projectId: string, period: string) {
    const project = await this.projects.assertAccess(actor, projectId);
    let bounds;
    try {
      bounds = periodBounds(period);
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }
    const shiftHours = project.workingHoursPerShift;

    const [zones, entries, manhourRows, permitRows, obsRows] = await Promise.all([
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
      this.prisma.db.observation.groupBy({
        by: ["zoneId"],
        where: { projectId, status: ObservationStatus.OPEN, severity: Severity.HIGH },
        _count: { _all: true },
      }),
    ]);

    const hoursByZone = new Map(
      manhourRows.map((r) => [r.zoneId, (r._sum.headcount ?? 0) * shiftHours]),
    );
    const activeByZone = new Map(permitRows.map((r) => [r.zoneId, r._count._all]));
    const highObsByZone = new Map(obsRows.map((r) => [r.zoneId, r._count._all]));

    const zoneRows = zones.map((z) => {
      const d = zoneDeltas(
        entries.filter((e) => e.zoneId === z.id),
        bounds,
      );
      const hours = hoursByZone.get(z.id) ?? 0;
      const activePermits = activeByZone.get(z.id) ?? 0;
      const openHighObservations = highObsByZone.get(z.id) ?? 0;
      const metrics = {
        zoneName: z.name,
        zoneNameAr: z.nameAr,
        hours,
        plannedPct: d.plannedEnd,
        verifiedPct: d.verifiedEnd,
        plannedDelta: d.plannedDelta,
        verifiedDelta: d.verifiedDelta,
        lei: d.lei,
        activePermits,
        openHighObservations,
      };
      return {
        zoneId: z.id,
        name: z.name,
        nameAr: z.nameAr,
        ...metrics,
        insight: this.insights.forZone(metrics),
      };
    });

    const totalHours = zoneRows.reduce((s, z) => s + z.hours, 0);
    return { period, shiftHours, totalHours, zones: zoneRows };
  }
}
