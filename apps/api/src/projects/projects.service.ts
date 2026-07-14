import { Injectable, NotFoundException } from "@nestjs/common";
import type { Project } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import type { AuthUser } from "../common/auth-user";
import { assertTenantAccess, readScope, resolveWriteOrgId } from "../common/tenant";
import { CreateProjectDto, UpdateProjectDto } from "./dto/project.dto";

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Load a project and enforce tenant access. Used across zones/crew/tasks to
   * authorize child resources by their parent project's org (spec §4).
   * Cross-tenant access throws NotFound (no existence leak).
   */
  async assertAccess(actor: AuthUser, projectId: string): Promise<Project> {
    const project = await this.prisma.db.project.findUnique({
      where: { id: projectId },
    });
    if (!project) throw new NotFoundException("Project not found");
    assertTenantAccess(actor, project.orgId);
    return project;
  }

  create(actor: AuthUser, dto: CreateProjectDto) {
    const orgId = resolveWriteOrgId(actor, dto.orgId);
    return this.prisma.db.project.create({
      data: {
        orgId,
        name: dto.name,
        nameAr: dto.nameAr,
        code: dto.code,
        location: dto.location,
        lat: dto.lat,
        lng: dto.lng,
        startDate: dto.startDate ? new Date(dto.startDate) : undefined,
        plannedEndDate: dto.plannedEndDate
          ? new Date(dto.plannedEndDate)
          : undefined,
        status: dto.status,
        currency: dto.currency,
        workingHoursPerShift: dto.workingHoursPerShift,
      },
    });
  }

  list(actor: AuthUser) {
    return this.prisma.db.project.findMany({
      where: readScope(actor),
      orderBy: { createdAt: "desc" },
    });
  }

  get(actor: AuthUser, id: string) {
    return this.assertAccess(actor, id);
  }

  async update(actor: AuthUser, id: string, dto: UpdateProjectDto) {
    await this.assertAccess(actor, id);
    return this.prisma.db.project.update({
      where: { id },
      data: {
        name: dto.name,
        nameAr: dto.nameAr,
        code: dto.code,
        location: dto.location,
        lat: dto.lat,
        lng: dto.lng,
        startDate: dto.startDate ? new Date(dto.startDate) : undefined,
        plannedEndDate: dto.plannedEndDate
          ? new Date(dto.plannedEndDate)
          : undefined,
        status: dto.status,
        currency: dto.currency,
        workingHoursPerShift: dto.workingHoursPerShift,
      },
    });
  }

  async remove(actor: AuthUser, id: string) {
    await this.assertAccess(actor, id);
    return this.prisma.db.project.delete({ where: { id } });
  }

  /** Dashboard KPI bundle (spec §6/§8). */
  async summary(actor: AuthUser, id: string) {
    await this.assertAccess(actor, id);
    const now = new Date();
    const today = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );

    const [
      zones,
      crew,
      tasksOpen,
      tasksDone,
      tasksVerified,
      todayAttendance,
      progressEntries,
      openObs,
      openIncidents,
      activeSos,
      sosResponse,
    ] = await Promise.all([
      this.prisma.db.zone.count({ where: { projectId: id } }),
      this.prisma.db.crewMember.count({ where: { projectId: id } }),
      this.prisma.db.task.count({ where: { projectId: id, status: "OPEN" } }),
      this.prisma.db.task.count({ where: { projectId: id, status: "DONE" } }),
      this.prisma.db.task.count({ where: { projectId: id, status: "VERIFIED" } }),
      this.prisma.db.attendance.aggregate({
        where: { projectId: id, date: today },
        _sum: { headcount: true },
      }),
      this.prisma.db.progressEntry.findMany({
        where: { projectId: id },
        orderBy: { date: "asc" },
      }),
      this.prisma.db.observation.count({
        where: { projectId: id, status: { not: "CLOSED" } },
      }),
      this.prisma.db.incident.count({
        where: { projectId: id, status: { not: "CLOSED" } },
      }),
      this.prisma.db.sosAlert.count({ where: { projectId: id, status: "ACTIVE" } }),
      this.prisma.db.sosAlert.aggregate({
        where: { projectId: id, responseSeconds: { not: null } },
        _avg: { responseSeconds: true },
      }),
    ]);

    // Latest planned/verified per zone → project-level averages.
    const latestByZone = new Map<string, { planned: number; verified: number }>();
    for (const e of progressEntries) {
      latestByZone.set(e.zoneId, { planned: e.plannedPct, verified: e.verifiedPct });
    }
    const zoneVals = [...latestByZone.values()];
    const avg = (pick: (v: { planned: number; verified: number }) => number) =>
      zoneVals.length
        ? Math.round(zoneVals.reduce((s, v) => s + pick(v), 0) / zoneVals.length)
        : 0;

    return {
      projectId: id,
      zones,
      crew,
      tasks: {
        open: tasksOpen,
        done: tasksDone,
        verified: tasksVerified,
        total: tasksOpen + tasksDone + tasksVerified,
      },
      workersOnSite: todayAttendance._sum.headcount ?? 0,
      progress: { plannedPct: avg((v) => v.planned), verifiedPct: avg((v) => v.verified) },
      safety: {
        openObservations: openObs,
        openIncidents,
        activeSos,
        openItems: openObs + openIncidents + activeSos,
      },
      avgIncidentResponseSeconds: sosResponse._avg.responseSeconds
        ? Math.round(sosResponse._avg.responseSeconds)
        : null,
    };
  }
}
