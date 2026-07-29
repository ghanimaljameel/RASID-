import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  InspectionStatus,
  NcrStatus,
  Severity,
  type Inspection,
  type Ncr,
} from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { ProjectsService } from "../projects/projects.service";
import { assertZoneInProject } from "../common/zone-access";
import type { AuthUser } from "../common/auth-user";

export interface CreateInspectionInput {
  zoneId: string;
  title: string;
  itpRef?: string;
  scheduledFor: string;
}

@Injectable()
export class QualityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projects: ProjectsService,
  ) {}

  // ---- inspections ----

  async createInspection(actor: AuthUser, projectId: string, input: CreateInspectionInput) {
    await this.projects.assertAccess(actor, projectId);
    await assertZoneInProject(this.prisma, input.zoneId, projectId);
    const count = await this.prisma.db.inspection.count({ where: { projectId } });
    return this.prisma.db.inspection.create({
      data: {
        projectId,
        zoneId: input.zoneId,
        number: `INS-${String(count + 1).padStart(4, "0")}`,
        title: input.title,
        itpRef: input.itpRef,
        scheduledFor: new Date(input.scheduledFor),
        inspectorId: actor.userId,
        status: InspectionStatus.SCHEDULED,
      },
    });
  }

  async listInspections(actor: AuthUser, projectId: string, status?: InspectionStatus) {
    await this.projects.assertAccess(actor, projectId);
    return this.prisma.db.inspection.findMany({
      where: { projectId, ...(status ? { status } : {}) },
      orderBy: { scheduledFor: "desc" },
    });
  }

  async pass(actor: AuthUser, id: string, result?: Record<string, unknown>) {
    const insp = await this.loadInspection(actor, id);
    this.assertScheduled(insp);
    return this.prisma.db.inspection.update({
      where: { id },
      data: { status: InspectionStatus.PASSED, result: result ?? {} },
    });
  }

  /** Fail an inspection — auto-raises an NCR referencing it (spec §5). */
  async fail(
    actor: AuthUser,
    id: string,
    input: { description: string; severity?: Severity; result?: Record<string, unknown> },
  ) {
    const insp = await this.loadInspection(actor, id);
    this.assertScheduled(insp);
    const updated = await this.prisma.db.inspection.update({
      where: { id },
      data: { status: InspectionStatus.FAILED, result: input.result ?? {} },
    });
    const ncr = await this.createNcr(actor, insp.projectId, {
      zoneId: insp.zoneId,
      inspectionId: insp.id,
      description: input.description,
      severity: input.severity ?? Severity.MEDIUM,
    });
    return { inspection: updated, ncr };
  }

  // ---- NCRs ----

  async createNcr(
    actor: AuthUser,
    projectId: string,
    input: { zoneId: string; description: string; severity: Severity; inspectionId?: string },
  ): Promise<Ncr> {
    await this.projects.assertAccess(actor, projectId);
    await assertZoneInProject(this.prisma, input.zoneId, projectId);
    const count = await this.prisma.db.ncr.count({ where: { projectId } });
    return this.prisma.db.ncr.create({
      data: {
        projectId,
        zoneId: input.zoneId,
        number: `NCR-${String(count + 1).padStart(4, "0")}`,
        inspectionId: input.inspectionId,
        description: input.description,
        severity: input.severity,
        raisedById: actor.userId,
        status: NcrStatus.OPEN,
      },
    });
  }

  async listNcrs(actor: AuthUser, projectId: string, status?: NcrStatus) {
    await this.projects.assertAccess(actor, projectId);
    return this.prisma.db.ncr.findMany({
      where: { projectId, ...(status ? { status } : {}) },
      orderBy: { createdAt: "desc" },
    });
  }

  async closeNcr(actor: AuthUser, id: string) {
    const ncr = await this.prisma.db.ncr.findUnique({ where: { id } });
    if (!ncr) throw new NotFoundException("NCR not found");
    await this.projects.assertAccess(actor, ncr.projectId);
    if (ncr.status === NcrStatus.CLOSED) {
      throw new BadRequestException("NCR already closed");
    }
    return this.prisma.db.ncr.update({
      where: { id },
      data: { status: NcrStatus.CLOSED, closedById: actor.userId, closedAt: new Date() },
    });
  }

  // ---- helpers ----

  private async loadInspection(actor: AuthUser, id: string): Promise<Inspection> {
    const insp = await this.prisma.db.inspection.findUnique({ where: { id } });
    if (!insp) throw new NotFoundException("Inspection not found");
    await this.projects.assertAccess(actor, insp.projectId);
    return insp;
  }

  private assertScheduled(insp: Inspection): void {
    if (insp.status !== InspectionStatus.SCHEDULED) {
      throw new BadRequestException(`Inspection already ${insp.status}`);
    }
  }
}
