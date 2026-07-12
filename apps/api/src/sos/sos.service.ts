import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Role, SosStatus, type SosAlert } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { ProjectsService } from "../projects/projects.service";
import { NotificationsService } from "../notifications/notifications.service";
import { SafetyGateway } from "../realtime/safety.gateway";
import type { AuthUser } from "../common/auth-user";

export interface RaiseSosInput {
  zoneId?: string;
  lat?: number;
  lng?: number;
  note?: string;
  raisedAt?: Date; // offline SOS carries its original time
}

@Injectable()
export class SosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projects: ProjectsService,
    private readonly notifications: NotificationsService,
    private readonly gateway: SafetyGateway,
  ) {}

  /**
   * Raise an SOS (spec §6/§7). Broadcasts over WebSocket and pushes to HSE +
   * PM instantly. Offline SOS replays with its original `raisedAt` and is
   * ordered first by the sync engine.
   */
  async raise(
    actor: AuthUser,
    projectId: string,
    input: RaiseSosInput,
    id?: string,
  ): Promise<SosAlert> {
    const project = await this.projects.assertAccess(actor, projectId);

    const data = {
      projectId,
      zoneId: input.zoneId,
      raisedById: actor.userId,
      raisedAt: input.raisedAt ?? new Date(),
      lat: input.lat,
      lng: input.lng,
      note: input.note,
      status: SosStatus.ACTIVE,
    };
    const alert = id
      ? await this.prisma.db.sosAlert.upsert({
          where: { id },
          update: {},
          create: { id, ...data },
        })
      : await this.prisma.db.sosAlert.create({ data });

    this.gateway.broadcastToProject(projectId, "sos", {
      id: alert.id,
      zoneId: alert.zoneId,
      lat: alert.lat,
      lng: alert.lng,
      raisedAt: alert.raisedAt,
    });
    await this.notifications.notifyRoles(
      project.orgId,
      [Role.HSE_OFFICER, Role.PROJECT_MANAGER],
      {
        type: "sos",
        title: "SOS raised",
        titleAr: "نداء استغاثة",
        body: "An SOS has been raised on site.",
        bodyAr: "تم إطلاق نداء استغاثة في الموقع.",
        data: { sosId: alert.id, projectId },
      },
    );
    return alert;
  }

  async respond(actor: AuthUser, id: string) {
    const alert = await this.load(actor, id);
    if (alert.status !== SosStatus.ACTIVE) {
      throw new BadRequestException(`SOS is ${alert.status}`);
    }
    const now = new Date();
    const responseSeconds = Math.max(
      0,
      Math.round((now.getTime() - alert.raisedAt.getTime()) / 1000),
    );
    const updated = await this.prisma.db.sosAlert.update({
      where: { id },
      data: {
        status: SosStatus.RESPONDING,
        respondedById: actor.userId,
        respondedAt: now,
        responseSeconds,
      },
    });
    this.gateway.broadcastToProject(alert.projectId, "sos.update", {
      id,
      status: updated.status,
      responseSeconds,
    });
    return updated;
  }

  async resolve(actor: AuthUser, id: string, note?: string) {
    const alert = await this.load(actor, id);
    if (alert.status === SosStatus.RESOLVED) {
      throw new BadRequestException("SOS already resolved");
    }
    const updated = await this.prisma.db.sosAlert.update({
      where: { id },
      data: { status: SosStatus.RESOLVED, resolvedAt: new Date(), note: note ?? alert.note },
    });
    this.gateway.broadcastToProject(alert.projectId, "sos.update", {
      id,
      status: updated.status,
    });
    return updated;
  }

  async list(actor: AuthUser, projectId: string, status?: SosStatus) {
    await this.projects.assertAccess(actor, projectId);
    return this.prisma.db.sosAlert.findMany({
      where: { projectId, ...(status ? { status } : {}) },
      orderBy: { raisedAt: "desc" },
    });
  }

  private async load(actor: AuthUser, id: string): Promise<SosAlert> {
    const alert = await this.prisma.db.sosAlert.findUnique({ where: { id } });
    if (!alert) throw new NotFoundException("SOS not found");
    await this.projects.assertAccess(actor, alert.projectId);
    return alert;
  }
}
