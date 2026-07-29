import { Injectable, NotFoundException } from "@nestjs/common";
import { IncidentStatus, IncidentType, type Incident } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { ProjectsService } from "../projects/projects.service";
import { assertZoneInProject } from "../common/zone-access";
import type { AuthUser } from "../common/auth-user";

export interface CreateIncidentInput {
  type: IncidentType;
  zoneId?: string;
  description: string;
  occurredAt: Date;
  responseSeconds?: number;
}

@Injectable()
export class IncidentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projects: ProjectsService,
  ) {}

  async create(actor: AuthUser, projectId: string, input: CreateIncidentInput) {
    await this.projects.assertAccess(actor, projectId);
    if (input.zoneId) await assertZoneInProject(this.prisma, input.zoneId, projectId);
    return this.prisma.db.incident.create({
      data: {
        projectId,
        zoneId: input.zoneId,
        type: input.type,
        description: input.description,
        occurredAt: input.occurredAt,
        responseSeconds: input.responseSeconds,
        reportedById: actor.userId,
        status: IncidentStatus.OPEN,
      },
    });
  }

  async list(actor: AuthUser, projectId: string, status?: IncidentStatus) {
    await this.projects.assertAccess(actor, projectId);
    return this.prisma.db.incident.findMany({
      where: { projectId, ...(status ? { status } : {}) },
      orderBy: { occurredAt: "desc" },
    });
  }

  async get(actor: AuthUser, id: string): Promise<Incident> {
    return this.load(actor, id);
  }

  async setStatus(actor: AuthUser, id: string, status: IncidentStatus) {
    await this.load(actor, id);
    return this.prisma.db.incident.update({ where: { id }, data: { status } });
  }

  private async load(actor: AuthUser, id: string): Promise<Incident> {
    const inc = await this.prisma.db.incident.findUnique({ where: { id } });
    if (!inc) throw new NotFoundException("Incident not found");
    await this.projects.assertAccess(actor, inc.projectId);
    return inc;
  }
}
