import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  ObservationType,
  PermitStatus,
  PermitType,
  Role,
  Severity,
  type Permit,
} from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { ProjectsService } from "../projects/projects.service";
import { assertZoneInProject, assertUserInOrg } from "../common/zone-access";
import { AttendanceService } from "../attendance/attendance.service";
import { ObservationsService } from "../observations/observations.service";
import { NotificationsService } from "../notifications/notifications.service";
import { SafetyGateway } from "../realtime/safety.gateway";
import type { AuthUser } from "../common/auth-user";
import { CreatePermitDto } from "./dto/permit.dto";

const PREFIX: Record<PermitType, string> = {
  HOT_WORK: "HW",
  LIFTING: "LF",
  CONFINED_SPACE: "CS",
  EXCAVATION: "EX",
  WORK_AT_HEIGHT: "WH",
};

@Injectable()
export class PermitsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projects: ProjectsService,
    private readonly attendance: AttendanceService,
    private readonly observations: ObservationsService,
    private readonly notifications: NotificationsService,
    private readonly gateway: SafetyGateway,
  ) {}

  async request(actor: AuthUser, projectId: string, dto: CreatePermitDto) {
    const project = await this.projects.assertAccess(actor, projectId);
    await assertZoneInProject(this.prisma, dto.zoneId, projectId);
    if (dto.fireWatchUserId) {
      await assertUserInOrg(this.prisma, dto.fireWatchUserId, project.orgId);
    }
    const number = await this.nextNumber(projectId, dto.type);
    const permit = await this.prisma.db.permit.create({
      data: {
        projectId,
        zoneId: dto.zoneId,
        number,
        type: dto.type,
        description: dto.description,
        requestedById: actor.userId,
        status: PermitStatus.REQUESTED,
        validFrom: dto.validFrom ? new Date(dto.validFrom) : undefined,
        validTo: dto.validTo ? new Date(dto.validTo) : undefined,
        conditions: dto.conditions ?? undefined,
        fireWatchUserId: dto.fireWatchUserId,
      },
    });
    await this.event(permit.id, actor.userId, "REQUESTED");
    return permit;
  }

  async approve(actor: AuthUser, id: string) {
    const permit = await this.load(actor, id);
    this.assertStatus(permit, [PermitStatus.REQUESTED]);
    const updated = await this.transition(id, PermitStatus.APPROVED, {
      approvedById: actor.userId,
    });
    await this.event(id, actor.userId, "APPROVED");
    await this.notifyRequester(permit, "permit.approved", "Permit approved", "تمت الموافقة على التصريح");
    return updated;
  }

  /**
   * Activate a permit. HOT_WORK cannot go ACTIVE unless the assigned fire watch
   * is present today in the zone (spec §6 — the HW-118 rule). On violation the
   * permit is HELD, a HIGH observation is auto-raised, and HSE is notified.
   */
  async activate(actor: AuthUser, id: string) {
    const permit = await this.load(actor, id);
    this.assertStatus(permit, [PermitStatus.APPROVED]);

    if (permit.type === PermitType.HOT_WORK) {
      const present =
        !!permit.fireWatchUserId &&
        (await this.attendance.isPresentToday(
          permit.projectId,
          permit.zoneId,
          permit.fireWatchUserId,
        ));
      if (!present) {
        return this.blockForFireWatch(actor, permit);
      }
    }

    const updated = await this.transition(id, PermitStatus.ACTIVE, {});
    await this.event(id, actor.userId, "ACTIVATED");
    await this.notifyRequester(permit, "permit.active", "Permit is active", "التصريح فعّال الآن");
    return { permit: updated, fireWatchViolation: false as const };
  }

  private async blockForFireWatch(actor: AuthUser, permit: Permit) {
    const held = await this.transition(permit.id, PermitStatus.HELD, {});
    await this.event(
      permit.id,
      actor.userId,
      "HELD",
      "Activation blocked: fire watch not present in zone",
    );

    const observation = await this.observations.raise(actor, permit.projectId, {
      zoneId: permit.zoneId,
      type: ObservationType.UNSAFE_CONDITION,
      severity: Severity.HIGH,
      description: `Hot work permit ${permit.number} activation attempted without a fire watch present in the zone.`,
    });

    const project = await this.prisma.db.project.findUniqueOrThrow({
      where: { id: permit.projectId },
      select: { orgId: true },
    });
    await this.notifications.notifyRoles(
      project.orgId,
      [Role.HSE_OFFICER, Role.PROJECT_MANAGER],
      {
        type: "permit.fireWatchViolation",
        title: `Fire watch missing — ${permit.number}`,
        titleAr: `غياب مراقب الحريق — ${permit.number}`,
        body: `Hot work permit ${permit.number} was held; no fire watch present.`,
        bodyAr: `تم تعليق تصريح العمل الساخن ${permit.number}؛ لا يوجد مراقب حريق.`,
        data: { permitId: permit.id, observationId: observation.id },
      },
    );

    this.gateway.broadcastToProject(permit.projectId, "permit.violation", {
      permitId: permit.id,
      number: permit.number,
      observationId: observation.id,
    });

    return {
      permit: held,
      fireWatchViolation: true as const,
      observation,
    };
  }

  async hold(actor: AuthUser, id: string, note?: string) {
    const permit = await this.load(actor, id);
    this.assertStatus(permit, [PermitStatus.ACTIVE, PermitStatus.APPROVED]);
    const updated = await this.transition(id, PermitStatus.HELD, {});
    await this.event(id, actor.userId, "HELD", note);
    return updated;
  }

  async close(actor: AuthUser, id: string, note?: string) {
    const permit = await this.load(actor, id);
    this.assertStatus(permit, [PermitStatus.ACTIVE, PermitStatus.HELD]);
    const updated = await this.transition(id, PermitStatus.CLOSED, {
      closedById: actor.userId,
    });
    await this.event(id, actor.userId, "CLOSED", note);
    await this.notifyRequester(permit, "permit.closed", "Permit closed", "تم إغلاق التصريح");
    return updated;
  }

  async reject(actor: AuthUser, id: string, note?: string) {
    const permit = await this.load(actor, id);
    this.assertStatus(permit, [PermitStatus.REQUESTED, PermitStatus.APPROVED]);
    const updated = await this.transition(id, PermitStatus.REJECTED, {});
    await this.event(id, actor.userId, "REJECTED", note);
    await this.notifyRequester(permit, "permit.rejected", "Permit rejected", "تم رفض التصريح");
    return updated;
  }

  async list(
    actor: AuthUser,
    projectId: string,
    filter: { status?: PermitStatus; type?: PermitType },
  ) {
    await this.projects.assertAccess(actor, projectId);
    return this.prisma.db.permit.findMany({
      where: {
        projectId,
        ...(filter.status ? { status: filter.status } : {}),
        ...(filter.type ? { type: filter.type } : {}),
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async get(actor: AuthUser, id: string) {
    const permit = await this.load(actor, id);
    const timeline = await this.prisma.db.permitEvent.findMany({
      where: { permitId: id },
      orderBy: { at: "asc" },
    });
    return { ...permit, timeline };
  }

  // ---- helpers ----

  private async load(actor: AuthUser, id: string): Promise<Permit> {
    const permit = await this.prisma.db.permit.findUnique({ where: { id } });
    if (!permit) throw new NotFoundException("Permit not found");
    await this.projects.assertAccess(actor, permit.projectId);
    return permit;
  }

  private assertStatus(permit: Permit, allowed: PermitStatus[]): void {
    if (!allowed.includes(permit.status)) {
      throw new BadRequestException(
        `Permit is ${permit.status}; expected one of ${allowed.join(", ")}`,
      );
    }
  }

  private transition(
    id: string,
    status: PermitStatus,
    extra: Record<string, unknown>,
  ) {
    return this.prisma.db.permit.update({
      where: { id },
      data: { status, ...extra },
    });
  }

  private async event(permitId: string, actorId: string, action: string, note?: string) {
    await this.prisma.db.permitEvent.create({
      data: { permitId, actorId, action, note },
    });
  }

  private async notifyRequester(
    permit: Permit,
    type: string,
    title: string,
    titleAr: string,
  ) {
    await this.notifications.notifyUsers([permit.requestedById], {
      type,
      title: `${title} — ${permit.number}`,
      titleAr: `${titleAr} — ${permit.number}`,
      body: `Permit ${permit.number}`,
      bodyAr: `التصريح ${permit.number}`,
      data: { permitId: permit.id },
    });
  }

  private async nextNumber(projectId: string, type: PermitType): Promise<string> {
    const count = await this.prisma.db.permit.count({
      where: { projectId, type },
    });
    return `${PREFIX[type]}-${100 + count + 1}`;
  }
}
