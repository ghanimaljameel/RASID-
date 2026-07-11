import { BadRequestException, ForbiddenException } from "@nestjs/common";
import { DailyLogStatus, Role } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { DailyLogsService } from "./daily-logs.service";
import type { PrismaService } from "../prisma/prisma.service";
import type { ProjectsService } from "../projects/projects.service";
import type { FilesService } from "../files/files.service";
import type { WeatherService } from "../weather/weather.service";
import type { AuthUser } from "../common/auth-user";

const foreman: AuthUser = { userId: "f1", orgId: "orgA", role: Role.FOREMAN };
const pm: AuthUser = { userId: "m1", orgId: "orgA", role: Role.PROJECT_MANAGER };

function setup(log: Record<string, unknown>) {
  const dailyLog = {
    findUnique: vi.fn().mockResolvedValue(log),
    update: vi.fn().mockImplementation((a: { data: unknown }) => ({ ...log, ...(a.data as object) })),
  };
  const prisma = { db: { dailyLog } } as unknown as PrismaService;
  const projects = { assertAccess: vi.fn().mockResolvedValue({ id: "p1", orgId: "orgA" }) } as unknown as ProjectsService;
  const files = {} as FilesService;
  const weather = {} as WeatherService;
  return { svc: new DailyLogsService(prisma, projects, files, weather), dailyLog };
}

describe("DailyLogsService lifecycle", () => {
  it("submits a DRAFT log (DRAFT → SUBMITTED) by its author", async () => {
    const { svc, dailyLog } = setup({ id: "l1", projectId: "p1", foremanId: "f1", status: DailyLogStatus.DRAFT });
    const res = (await svc.submit(foreman, "l1")) as unknown as { status: DailyLogStatus };
    expect(res.status).toBe(DailyLogStatus.SUBMITTED);
    expect(dailyLog.update).toHaveBeenCalled();
  });

  it("forbids a non-author foreman from submitting", async () => {
    const { svc } = setup({ id: "l1", projectId: "p1", foremanId: "other", status: DailyLogStatus.DRAFT });
    await expect(svc.submit(foreman, "l1")).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("approves a SUBMITTED log (SUBMITTED → APPROVED) and records approver", async () => {
    const { svc, dailyLog } = setup({ id: "l1", projectId: "p1", status: DailyLogStatus.SUBMITTED });
    const res = (await svc.approve(pm, "l1")) as unknown as { status: DailyLogStatus };
    expect(res.status).toBe(DailyLogStatus.APPROVED);
    expect(dailyLog.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ approvedById: "m1" }) }),
    );
  });

  it("rejects approving a non-submitted log", async () => {
    const { svc } = setup({ id: "l1", projectId: "p1", status: DailyLogStatus.DRAFT });
    await expect(svc.approve(pm, "l1")).rejects.toBeInstanceOf(BadRequestException);
  });

  it("returns a SUBMITTED log with a reason (→ RETURNED)", async () => {
    const { svc, dailyLog } = setup({ id: "l1", projectId: "p1", status: DailyLogStatus.SUBMITTED });
    const res = (await svc.returnToForeman(pm, "l1", "fix headcount")) as unknown as { status: DailyLogStatus; returnReason: string };
    expect(res.status).toBe(DailyLogStatus.RETURNED);
    expect(dailyLog.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ returnReason: "fix headcount" }) }),
    );
  });

  it("rejects editing a SUBMITTED log", async () => {
    const { svc } = setup({ id: "l1", projectId: "p1", foremanId: "f1", status: DailyLogStatus.SUBMITTED });
    await expect(svc.update(foreman, "l1", { headcount: 5 })).rejects.toBeInstanceOf(BadRequestException);
  });

  it("allows resubmitting a RETURNED log and clears the reason", async () => {
    const { svc, dailyLog } = setup({ id: "l1", projectId: "p1", foremanId: "f1", status: DailyLogStatus.RETURNED });
    await svc.submit(foreman, "l1");
    expect(dailyLog.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ returnReason: null }) }),
    );
  });
});
