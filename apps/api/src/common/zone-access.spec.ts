import { BadRequestException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import type { PrismaService } from "../prisma/prisma.service";
import { assertZoneInProject, assertUserInOrg } from "./zone-access";

function prismaWith(zone: unknown, user: unknown): PrismaService {
  return {
    db: {
      zone: { findUnique: vi.fn().mockResolvedValue(zone) },
      user: { findUnique: vi.fn().mockResolvedValue(user) },
    },
  } as unknown as PrismaService;
}

describe("zone-access guards (spec §14 tenant isolation)", () => {
  it("accepts a zone that belongs to the project", async () => {
    const prisma = prismaWith({ id: "z1", projectId: "p1" }, null);
    await expect(assertZoneInProject(prisma, "z1", "p1")).resolves.toBeUndefined();
  });

  it("rejects a zone from another project (IDOR / cross-tenant tagging)", async () => {
    const prisma = prismaWith({ id: "z1", projectId: "OTHER" }, null);
    await expect(assertZoneInProject(prisma, "z1", "p1")).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it("rejects a zone id that does not exist", async () => {
    const prisma = prismaWith(null, null);
    await expect(assertZoneInProject(prisma, "ghost", "p1")).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it("accepts a user in the project's organization", async () => {
    const prisma = prismaWith(null, { orgId: "orgA" });
    await expect(assertUserInOrg(prisma, "u1", "orgA")).resolves.toBeUndefined();
  });

  it("rejects a user from another organization", async () => {
    const prisma = prismaWith(null, { orgId: "orgB" });
    await expect(assertUserInOrg(prisma, "u1", "orgA")).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});
