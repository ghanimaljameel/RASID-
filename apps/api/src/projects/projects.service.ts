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

  /** Dashboard KPI bundle (spec §6). Extended with earned-value in M6. */
  async summary(actor: AuthUser, id: string) {
    await this.assertAccess(actor, id);
    const [zones, crew, tasksOpen, tasksDone, tasksVerified] = await Promise.all([
      this.prisma.db.zone.count({ where: { projectId: id } }),
      this.prisma.db.crewMember.count({ where: { projectId: id } }),
      this.prisma.db.task.count({ where: { projectId: id, status: "OPEN" } }),
      this.prisma.db.task.count({ where: { projectId: id, status: "DONE" } }),
      this.prisma.db.task.count({ where: { projectId: id, status: "VERIFIED" } }),
    ]);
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
    };
  }
}
