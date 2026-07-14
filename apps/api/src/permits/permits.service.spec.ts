import { BadRequestException } from "@nestjs/common";
import { PermitStatus, PermitType, Role, Severity } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { PermitsService } from "./permits.service";
import type { PrismaService } from "../prisma/prisma.service";
import type { ProjectsService } from "../projects/projects.service";
import type { AttendanceService } from "../attendance/attendance.service";
import type { ObservationsService } from "../observations/observations.service";
import type { NotificationsService } from "../notifications/notifications.service";
import type { SafetyGateway } from "../realtime/safety.gateway";
import type { AuthUser } from "../common/auth-user";

const hse: AuthUser = { userId: "h1", orgId: "orgA", role: Role.HSE_OFFICER };

function setup(permit: Record<string, unknown>, fireWatchPresent: boolean) {
  const permitApi = {
    findUnique: vi.fn().mockResolvedValue(permit),
    update: vi.fn().mockImplementation((a: { data: { status: PermitStatus } }) => ({ ...permit, ...a.data })),
    count: vi.fn().mockResolvedValue(0),
    create: vi.fn(),
  };
  const permitEvent = { create: vi.fn() };
  const project = { findUniqueOrThrow: vi.fn().mockResolvedValue({ orgId: "orgA" }) };
  const prisma = { db: { permit: permitApi, permitEvent, project } } as unknown as PrismaService;
  const projects = { assertAccess: vi.fn().mockResolvedValue({ id: "p1", orgId: "orgA" }) } as unknown as ProjectsService;
  const attendance = { isPresentToday: vi.fn().mockResolvedValue(fireWatchPresent) } as unknown as AttendanceService;
  const observations = { raise: vi.fn().mockResolvedValue({ id: "obs-1", severity: Severity.HIGH }) } as unknown as ObservationsService;
  const notifications = { notifyRoles: vi.fn().mockResolvedValue(["h1"]), notifyUsers: vi.fn().mockResolvedValue(1) } as unknown as NotificationsService;
  const gateway = { broadcastToProject: vi.fn() } as unknown as SafetyGateway;
  const svc = new PermitsService(prisma, projects, attendance, observations, notifications, gateway);
  return { svc, permitApi, permitEvent, observations, notifications, gateway };
}

describe("PermitsService — HW-118 fire-watch rule (spec §6)", () => {
  const approvedHotWork = {
    id: "HW-118",
    projectId: "p1",
    zoneId: "zone-4",
    number: "HW-118",
    type: PermitType.HOT_WORK,
    status: PermitStatus.APPROVED,
    fireWatchUserId: "fw-user",
    requestedById: "r1",
  };

  it("BLOCKS activation when the fire watch is absent → HELD + HIGH observation + HSE notified", async () => {
    const { svc, observations, notifications, gateway } = setup(approvedHotWork, false);
    const res = await svc.activate(hse, "HW-118");

    expect(res.fireWatchViolation).toBe(true);
    expect(res.permit.status).toBe(PermitStatus.HELD);
    expect(observations.raise).toHaveBeenCalledWith(
      hse,
      "p1",
      expect.objectContaining({ severity: Severity.HIGH, zoneId: "zone-4" }),
    );
    expect(notifications.notifyRoles).toHaveBeenCalledWith(
      "orgA",
      expect.arrayContaining([Role.HSE_OFFICER, Role.PROJECT_MANAGER]),
      expect.objectContaining({ type: "permit.fireWatchViolation" }),
    );
    expect(gateway.broadcastToProject).toHaveBeenCalledWith(
      "p1",
      "permit.violation",
      expect.objectContaining({ number: "HW-118" }),
    );
  });

  it("ACTIVATES when the fire watch is present today in the zone", async () => {
    const { svc, observations } = setup(approvedHotWork, true);
    const res = await svc.activate(hse, "HW-118");
    expect(res.fireWatchViolation).toBe(false);
    expect(res.permit.status).toBe(PermitStatus.ACTIVE);
    expect(observations.raise).not.toHaveBeenCalled();
  });

  it("activates a non-hot-work permit without the fire-watch check", async () => {
    const { svc } = setup(
      { ...approvedHotWork, type: PermitType.LIFTING, fireWatchUserId: null },
      false,
    );
    const res = await svc.activate(hse, "LF-1");
    expect(res.permit.status).toBe(PermitStatus.ACTIVE);
  });

  it("rejects activating a permit that is not APPROVED", async () => {
    const { svc } = setup({ ...approvedHotWork, status: PermitStatus.REQUESTED }, true);
    await expect(svc.activate(hse, "HW-118")).rejects.toBeInstanceOf(BadRequestException);
  });
});
