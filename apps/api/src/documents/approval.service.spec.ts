import { BadRequestException, ForbiddenException } from "@nestjs/common";
import { ApprovalStatus, DocumentStatus, Role } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { ApprovalService } from "./approval.service";
import type { PrismaService } from "../prisma/prisma.service";
import type { ProjectsService } from "../projects/projects.service";
import type { NotificationsService } from "../notifications/notifications.service";
import type { AuthUser } from "../common/auth-user";

const approver = (id: string): AuthUser => ({ userId: id, orgId: "orgA", role: Role.OWNER_VIEWER });

function setup(flow: Record<string, unknown> | null) {
  const document = {
    findUnique: vi.fn().mockResolvedValue({ id: "d1", projectId: "p1", title: "Method Statement" }),
    update: vi.fn().mockResolvedValue({}),
  };
  const approvalFlow = {
    upsert: vi.fn().mockImplementation((a: { create: object }) => a.create),
    findUnique: vi.fn().mockResolvedValue(flow),
    update: vi.fn().mockImplementation((a: { data: object }) => ({ ...flow, ...a.data })),
  };
  const prisma = { db: { document, approvalFlow } } as unknown as PrismaService;
  const projects = { assertAccess: vi.fn().mockResolvedValue({ orgId: "orgA" }) } as unknown as ProjectsService;
  const notifications = { notifyUsers: vi.fn() } as unknown as NotificationsService;
  return { svc: new ApprovalService(prisma, projects, notifications), document, approvalFlow };
}

describe("ApprovalService — 2-step flow", () => {
  it("starts a flow and puts the document in review", async () => {
    const { svc, document } = setup(null);
    await svc.start(approver("u1"), "d1", ["u1", "u2"]);
    expect(document.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: DocumentStatus.IN_REVIEW } }),
    );
  });

  it("forbids approval by anyone but the current-step approver", async () => {
    const { svc } = setup({ documentId: "d1", steps: ["u1", "u2"], currentStep: 0, status: ApprovalStatus.PENDING, events: [] });
    await expect(svc.approve(approver("u2"), "d1")).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("advances to step 2 after the first approval (not yet APPROVED)", async () => {
    const { svc, document, approvalFlow } = setup({ documentId: "d1", steps: ["u1", "u2"], currentStep: 0, status: ApprovalStatus.PENDING, events: [] });
    const res = (await svc.approve(approver("u1"), "d1")) as unknown as { currentStep: number };
    expect(res.currentStep).toBe(1);
    expect(document.update).not.toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: DocumentStatus.APPROVED } }),
    );
    expect(approvalFlow.update).toHaveBeenCalled();
  });

  it("marks document + flow APPROVED after the final approval", async () => {
    const { svc, document } = setup({ documentId: "d1", steps: ["u1", "u2"], currentStep: 1, status: ApprovalStatus.PENDING, events: [] });
    const res = (await svc.approve(approver("u2"), "d1")) as unknown as { status: ApprovalStatus };
    expect(res.status).toBe(ApprovalStatus.APPROVED);
    expect(document.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: DocumentStatus.APPROVED } }),
    );
  });

  it("rejects → flow REJECTED and document back to DRAFT", async () => {
    const { svc, document } = setup({ documentId: "d1", steps: ["u1", "u2"], currentStep: 0, status: ApprovalStatus.PENDING, events: [] });
    const res = (await svc.reject(approver("u1"), "d1", "missing calcs")) as unknown as { status: ApprovalStatus };
    expect(res.status).toBe(ApprovalStatus.REJECTED);
    expect(document.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: DocumentStatus.DRAFT } }),
    );
  });

  it("refuses to act on an already-finished flow", async () => {
    const { svc } = setup({ documentId: "d1", steps: ["u1"], currentStep: 0, status: ApprovalStatus.APPROVED, events: [] });
    await expect(svc.approve(approver("u1"), "d1")).rejects.toBeInstanceOf(BadRequestException);
  });
});
