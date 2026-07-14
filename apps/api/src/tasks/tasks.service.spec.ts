import {
  BadRequestException,
  ForbiddenException,
} from "@nestjs/common";
import { Role, TaskStatus } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { TasksService } from "./tasks.service";
import type { PrismaService } from "../prisma/prisma.service";
import type { ProjectsService } from "../projects/projects.service";
import type { AuthUser } from "../common/auth-user";

const foreman: AuthUser = { userId: "f1", orgId: "orgA", role: Role.FOREMAN };
const engineer: AuthUser = { userId: "e1", orgId: "orgA", role: Role.SITE_ENGINEER };

function setup(task: Record<string, unknown>) {
  const taskApi = {
    findUnique: vi.fn().mockResolvedValue(task),
    update: vi.fn().mockImplementation((a: { data: unknown }) => ({ ...task, ...(a.data as object) })),
  };
  const prisma = { db: { task: taskApi } } as unknown as PrismaService;
  const projects = {
    assertAccess: vi.fn().mockResolvedValue({ id: "p1", orgId: "orgA" }),
  } as unknown as ProjectsService;
  return { svc: new TasksService(prisma, projects), taskApi };
}

describe("TasksService state machine", () => {
  it("lets the assignee complete an OPEN task (OPEN → DONE)", async () => {
    const { svc, taskApi } = setup({
      id: "t1",
      projectId: "p1",
      assigneeId: "f1",
      status: TaskStatus.OPEN,
    });
    const res = (await svc.complete(foreman, "t1")) as unknown as { status: TaskStatus };
    expect(res.status).toBe(TaskStatus.DONE);
    expect(taskApi.update).toHaveBeenCalled();
  });

  it("forbids a non-assignee foreman from completing", async () => {
    const { svc } = setup({
      id: "t1",
      projectId: "p1",
      assigneeId: "other",
      status: TaskStatus.OPEN,
    });
    await expect(svc.complete(foreman, "t1")).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it("rejects completing an already-DONE task", async () => {
    const { svc } = setup({
      id: "t1",
      projectId: "p1",
      assigneeId: "f1",
      status: TaskStatus.DONE,
    });
    await expect(svc.complete(foreman, "t1")).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it("verifies a DONE task (DONE → VERIFIED) and records verifier", async () => {
    const { svc, taskApi } = setup({
      id: "t1",
      projectId: "p1",
      status: TaskStatus.DONE,
    });
    const res = (await svc.verify(engineer, "t1")) as unknown as { status: TaskStatus };
    expect(res.status).toBe(TaskStatus.VERIFIED);
    expect(taskApi.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ verifiedById: "e1" }) }),
    );
  });

  it("rejects verifying a task that is not DONE", async () => {
    const { svc } = setup({ id: "t1", projectId: "p1", status: TaskStatus.OPEN });
    await expect(svc.verify(engineer, "t1")).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});
