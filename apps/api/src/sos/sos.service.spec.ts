import { SosStatus } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { SosService } from "./sos.service";
import type { PrismaService } from "../prisma/prisma.service";
import type { ProjectsService } from "../projects/projects.service";
import type { NotificationsService } from "../notifications/notifications.service";
import type { SafetyGateway } from "../realtime/safety.gateway";
import type { AuthUser } from "../common/auth-user";

const hse: AuthUser = { userId: "h1", orgId: "orgA", role: "HSE_OFFICER" as never };

function setup(alert: Record<string, unknown>) {
  const sosAlert = {
    findUnique: vi.fn().mockResolvedValue(alert),
    update: vi.fn().mockImplementation((a: { data: Record<string, unknown> }) => ({ ...alert, ...a.data })),
    create: vi.fn(),
    upsert: vi.fn(),
  };
  const prisma = { db: { sosAlert } } as unknown as PrismaService;
  const projects = { assertAccess: vi.fn().mockResolvedValue({ orgId: "orgA" }) } as unknown as ProjectsService;
  const notifications = { notifyRoles: vi.fn() } as unknown as NotificationsService;
  const gateway = { broadcastToProject: vi.fn() } as unknown as SafetyGateway;
  return { svc: new SosService(prisma, projects, notifications, gateway), sosAlert };
}

describe("SosService", () => {
  it("records response time (seconds) between raise and respond", async () => {
    const raisedAt = new Date(Date.now() - 100_000); // 100s ago (1m40s)
    const { svc, sosAlert } = setup({
      id: "s1",
      projectId: "p1",
      raisedAt,
      status: SosStatus.ACTIVE,
    });
    const res = (await svc.respond(hse, "s1")) as unknown as { responseSeconds: number; status: SosStatus };
    expect(res.status).toBe(SosStatus.RESPONDING);
    expect(res.responseSeconds).toBeGreaterThanOrEqual(99);
    expect(res.responseSeconds).toBeLessThanOrEqual(101);
    expect(sosAlert.update).toHaveBeenCalled();
  });

  it("resolves an active/responding SOS", async () => {
    const { svc } = setup({ id: "s1", projectId: "p1", raisedAt: new Date(), status: SosStatus.RESPONDING });
    const res = (await svc.resolve(hse, "s1")) as unknown as { status: SosStatus };
    expect(res.status).toBe(SosStatus.RESOLVED);
  });
});
