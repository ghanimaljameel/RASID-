import { BadRequestException } from "@nestjs/common";
import { ObservationType, Role, Severity } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { ObservationsService } from "./observations.service";
import type { PrismaService } from "../prisma/prisma.service";
import type { ProjectsService } from "../projects/projects.service";
import type { AuthUser } from "../common/auth-user";

const foreman: AuthUser = { userId: "f1", orgId: "orgA", role: Role.FOREMAN };

/** Zone "z-own" belongs to project "p1"; "z-other" belongs to a different project. */
function setup() {
  const observationApi = {
    create: vi.fn().mockImplementation((a: { data: object }) => ({ id: "obs-1", ...a.data })),
    count: vi.fn().mockResolvedValue(0),
  };
  const prisma = {
    db: {
      observation: observationApi,
      zone: {
        findUnique: vi.fn().mockImplementation((a: { where: { id: string } }) =>
          a.where.id === "z-own"
            ? { id: "z-own", projectId: "p1" }
            : { id: a.where.id, projectId: "p-other" },
        ),
      },
      user: {
        findUnique: vi.fn().mockImplementation((a: { where: { id: string } }) =>
          a.where.id === "u-own" ? { orgId: "orgA" } : { orgId: "orgB" },
        ),
      },
      project: { findUniqueOrThrow: vi.fn().mockResolvedValue({ orgId: "orgA" }) },
    },
  } as unknown as PrismaService;
  const projects = {
    assertAccess: vi.fn().mockResolvedValue({ id: "p1", orgId: "orgA" }),
  } as unknown as ProjectsService;
  return { svc: new ObservationsService(prisma, projects), observationApi };
}

describe("ObservationsService.raise — zone/assignee ownership (spec §14)", () => {
  const base = { type: ObservationType.UNSAFE_CONDITION, severity: Severity.HIGH };

  it("creates an observation when the zone belongs to the project", async () => {
    const { svc, observationApi } = setup();
    const obs = await svc.raise(foreman, "p1", { ...base, zoneId: "z-own" });
    expect(obs.id).toBe("obs-1");
    expect(observationApi.create).toHaveBeenCalled();
  });

  it("rejects a zone from another project — the REST + sync IDOR path", async () => {
    const { svc, observationApi } = setup();
    await expect(
      svc.raise(foreman, "p1", { ...base, zoneId: "z-other" }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(observationApi.create).not.toHaveBeenCalled();
  });

  it("rejects an assignee from another organization", async () => {
    const { svc } = setup();
    await expect(
      svc.raise(foreman, "p1", { ...base, zoneId: "z-own", assignedToId: "u-other" }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
