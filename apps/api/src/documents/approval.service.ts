import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { ApprovalStatus, DocumentStatus, Prisma, Role } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { ProjectsService } from "../projects/projects.service";
import { NotificationsService } from "../notifications/notifications.service";
import type { AuthUser } from "../common/auth-user";

interface ApprovalEvent {
  step: number;
  actorId: string;
  action: "APPROVE" | "REJECT";
  note?: string;
  at: string;
}

@Injectable()
export class ApprovalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projects: ProjectsService,
    private readonly notifications: NotificationsService,
  ) {}

  /** Start an ordered approval flow (e.g. 2 steps) and put the doc in review. */
  async start(actor: AuthUser, documentId: string, steps: string[]) {
    if (steps.length < 1) throw new BadRequestException("At least one approver");
    const doc = await this.loadDoc(actor, documentId);

    const flow = await this.prisma.db.approvalFlow.upsert({
      where: { documentId },
      update: {
        steps,
        currentStep: 0,
        status: ApprovalStatus.PENDING,
        events: [],
      },
      create: {
        documentId,
        steps,
        currentStep: 0,
        status: ApprovalStatus.PENDING,
        events: [],
      },
    });
    await this.prisma.db.document.update({
      where: { id: documentId },
      data: { status: DocumentStatus.IN_REVIEW },
    });
    await this.notifyApprover(steps[0]!, doc.title, documentId);
    return flow;
  }

  async approve(actor: AuthUser, documentId: string, note?: string) {
    const { flow, steps } = await this.loadActiveFlow(actor, documentId);
    this.assertCurrentApprover(flow, steps, actor);

    const events = this.appendEvent(flow.events, {
      step: flow.currentStep,
      actorId: actor.userId,
      action: "APPROVE",
      note,
      at: new Date().toISOString(),
    });

    const isLast = flow.currentStep + 1 >= steps.length;
    if (isLast) {
      await this.prisma.db.document.update({
        where: { id: documentId },
        data: { status: DocumentStatus.APPROVED },
      });
      return this.prisma.db.approvalFlow.update({
        where: { documentId },
        data: { status: ApprovalStatus.APPROVED, events },
      });
    }

    const nextStep = flow.currentStep + 1;
    const updated = await this.prisma.db.approvalFlow.update({
      where: { documentId },
      data: { currentStep: nextStep, events },
    });
    await this.notifyApprover(steps[nextStep]!, documentId, documentId);
    return updated;
  }

  async reject(actor: AuthUser, documentId: string, note?: string) {
    const { flow, steps } = await this.loadActiveFlow(actor, documentId);
    this.assertCurrentApprover(flow, steps, actor);

    const events = this.appendEvent(flow.events, {
      step: flow.currentStep,
      actorId: actor.userId,
      action: "REJECT",
      note,
      at: new Date().toISOString(),
    });
    await this.prisma.db.document.update({
      where: { id: documentId },
      data: { status: DocumentStatus.DRAFT },
    });
    return this.prisma.db.approvalFlow.update({
      where: { documentId },
      data: { status: ApprovalStatus.REJECTED, events },
    });
  }

  // ---- helpers ----

  private async loadDoc(actor: AuthUser, documentId: string) {
    const doc = await this.prisma.db.document.findUnique({ where: { id: documentId } });
    if (!doc) throw new NotFoundException("Document not found");
    await this.projects.assertAccess(actor, doc.projectId);
    return doc;
  }

  private async loadActiveFlow(actor: AuthUser, documentId: string) {
    await this.loadDoc(actor, documentId);
    const flow = await this.prisma.db.approvalFlow.findUnique({ where: { documentId } });
    if (!flow) throw new NotFoundException("No approval flow");
    if (flow.status !== ApprovalStatus.PENDING) {
      throw new BadRequestException(`Flow already ${flow.status}`);
    }
    return { flow, steps: flow.steps as string[] };
  }

  private assertCurrentApprover(
    flow: { currentStep: number },
    steps: string[],
    actor: AuthUser,
  ) {
    // SUPER_ADMIN can act on any step; otherwise must be the current approver.
    if (actor.role === Role.SUPER_ADMIN) return;
    if (steps[flow.currentStep] !== actor.userId) {
      throw new ForbiddenException("Not the current step approver");
    }
  }

  private appendEvent(
    existing: Prisma.JsonValue | null,
    event: ApprovalEvent,
  ): Prisma.InputJsonValue {
    const arr = Array.isArray(existing) ? (existing as unknown[]) : [];
    return [...arr, event] as Prisma.InputJsonValue;
  }

  private async notifyApprover(userId: string, title: string, documentId: string) {
    await this.notifications.notifyUsers([userId], {
      type: "document.approvalRequested",
      title: "Document approval needed",
      titleAr: "مطلوب اعتماد مستند",
      body: `Your approval is requested for "${title}".`,
      bodyAr: "مطلوب اعتمادك لمستند.",
      data: { documentId },
    });
  }
}
