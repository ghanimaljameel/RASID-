import { Injectable, NotFoundException } from "@nestjs/common";
import {
  ObservationStatus,
  ObservationType,
  Severity,
  type Observation,
} from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { ProjectsService } from "../projects/projects.service";
import { assertZoneInProject, assertUserInOrg } from "../common/zone-access";
import type { AuthUser } from "../common/auth-user";
import { CreateObservationDto } from "./dto/observation.dto";

export interface RaiseObservationInput {
  zoneId: string;
  type: ObservationType;
  severity: Severity;
  description?: string;
  voiceNoteId?: string;
  assignedToId?: string;
  dueAt?: Date;
}

@Injectable()
export class ObservationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projects: ProjectsService,
  ) {}

  /** Core creation — reused by the controller and by the permit fire-watch rule. */
  async raise(
    actor: AuthUser,
    projectId: string,
    input: RaiseObservationInput,
  ): Promise<Observation> {
    // Client-supplied ids (REST + offline sync push) must belong to the
    // project — otherwise a caller could tag another tenant's zone/user.
    await assertZoneInProject(this.prisma, input.zoneId, projectId);
    if (input.assignedToId) {
      const project = await this.prisma.db.project.findUniqueOrThrow({
        where: { id: projectId },
        select: { orgId: true },
      });
      await assertUserInOrg(this.prisma, input.assignedToId, project.orgId);
    }
    const number = await this.nextNumber(projectId);
    return this.prisma.db.observation.create({
      data: {
        projectId,
        zoneId: input.zoneId,
        number,
        type: input.type,
        severity: input.severity,
        description: input.description,
        voiceNoteId: input.voiceNoteId,
        raisedById: actor.userId,
        assignedToId: input.assignedToId,
        status: input.assignedToId
          ? ObservationStatus.IN_PROGRESS
          : ObservationStatus.OPEN,
        dueAt: input.dueAt,
      },
    });
  }

  async create(actor: AuthUser, projectId: string, dto: CreateObservationDto) {
    await this.projects.assertAccess(actor, projectId);
    return this.raise(actor, projectId, {
      zoneId: dto.zoneId,
      type: dto.type,
      severity: dto.severity,
      description: dto.description,
      voiceNoteId: dto.voiceNoteId,
      assignedToId: dto.assignedToId,
      dueAt: dto.dueAt ? new Date(dto.dueAt) : undefined,
    });
  }

  async list(
    actor: AuthUser,
    projectId: string,
    filter: { status?: ObservationStatus; severity?: Severity; type?: ObservationType },
  ) {
    await this.projects.assertAccess(actor, projectId);
    return this.prisma.db.observation.findMany({
      where: {
        projectId,
        ...(filter.status ? { status: filter.status } : {}),
        ...(filter.severity ? { severity: filter.severity } : {}),
        ...(filter.type ? { type: filter.type } : {}),
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async get(actor: AuthUser, id: string): Promise<Observation> {
    const obs = await this.load(actor, id);
    return obs;
  }

  async assign(actor: AuthUser, id: string, assignedToId: string) {
    await this.load(actor, id);
    return this.prisma.db.observation.update({
      where: { id },
      data: { assignedToId, status: ObservationStatus.IN_PROGRESS },
    });
  }

  async close(actor: AuthUser, id: string) {
    await this.load(actor, id);
    return this.prisma.db.observation.update({
      where: { id },
      data: { status: ObservationStatus.CLOSED, closedAt: new Date() },
    });
  }

  private async load(actor: AuthUser, id: string): Promise<Observation> {
    const obs = await this.prisma.db.observation.findUnique({ where: { id } });
    if (!obs) throw new NotFoundException("Observation not found");
    await this.projects.assertAccess(actor, obs.projectId);
    return obs;
  }

  private async nextNumber(projectId: string): Promise<string> {
    const count = await this.prisma.db.observation.count({ where: { projectId } });
    return `OBS-${String(count + 1).padStart(4, "0")}`;
  }
}
