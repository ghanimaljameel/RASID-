import { Injectable } from "@nestjs/common";
import { AttendanceSource } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { ProjectsService } from "../projects/projects.service";
import type { AuthUser } from "../common/auth-user";

export interface CreateAttendanceInput {
  zoneId: string;
  date: string; // YYYY-MM-DD
  headcount: number;
  crewMemberIds?: string[];
  note?: string;
}

@Injectable()
export class AttendanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projects: ProjectsService,
  ) {}

  async create(actor: AuthUser, projectId: string, input: CreateAttendanceInput) {
    await this.projects.assertAccess(actor, projectId);
    return this.prisma.db.attendance.create({
      data: {
        projectId,
        zoneId: input.zoneId,
        date: new Date(input.date),
        foremanId: actor.userId,
        headcount: input.headcount,
        crewMemberIds: input.crewMemberIds ?? [],
        source: AttendanceSource.MANUAL,
        note: input.note,
      },
    });
  }

  async list(
    actor: AuthUser,
    projectId: string,
    filter: { zoneId?: string; from?: string; to?: string } = {},
  ) {
    await this.projects.assertAccess(actor, projectId);
    return this.prisma.db.attendance.findMany({
      where: {
        projectId,
        ...(filter.zoneId ? { zoneId: filter.zoneId } : {}),
        ...this.dateRange(filter.from, filter.to),
      },
      orderBy: { date: "desc" },
    });
  }

  /** Man-hours = Σ headcount × shift hours, per zone and total (spec §6). */
  async manHours(
    actor: AuthUser,
    projectId: string,
    filter: { from?: string; to?: string } = {},
  ) {
    const project = await this.projects.assertAccess(actor, projectId);
    const shiftHours = project.workingHoursPerShift;
    const rows = await this.prisma.db.attendance.groupBy({
      by: ["zoneId"],
      where: { projectId, ...this.dateRange(filter.from, filter.to) },
      _sum: { headcount: true },
    });

    const byZone = rows.map((r) => {
      const headcount = r._sum.headcount ?? 0;
      return { zoneId: r.zoneId, headcount, manHours: headcount * shiftHours };
    });
    const totalHeadcount = byZone.reduce((s, z) => s + z.headcount, 0);
    return {
      shiftHours,
      byZone,
      totalHeadcount,
      totalManHours: totalHeadcount * shiftHours,
    };
  }

  private dateRange(from?: string, to?: string) {
    if (!from && !to) return {};
    return {
      date: {
        ...(from ? { gte: new Date(from) } : {}),
        ...(to ? { lte: new Date(to) } : {}),
      },
    };
  }

  /**
   * Fire-watch presence check for the permit rule (spec §6): is the given user
   * recorded present today in the zone — as the reporting foreman or in the
   * attendance's crew list?
   */
  async isPresentToday(
    projectId: string,
    zoneId: string,
    userId: string,
    on = new Date(),
  ): Promise<boolean> {
    const day = new Date(
      Date.UTC(on.getUTCFullYear(), on.getUTCMonth(), on.getUTCDate()),
    );
    const rows = await this.prisma.db.attendance.findMany({
      where: { projectId, zoneId, date: day },
    });
    return rows.some(
      (r) =>
        r.foremanId === userId ||
        (Array.isArray(r.crewMemberIds) &&
          (r.crewMemberIds as unknown[]).includes(userId)),
    );
  }
}
