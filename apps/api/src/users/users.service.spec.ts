import { NotFoundException } from "@nestjs/common";
import { Role } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { UsersService } from "./users.service";
import type { PrismaService } from "../prisma/prisma.service";
import type { AuthUser } from "../common/auth-user";

const orgAdminA: AuthUser = { userId: "u1", orgId: "orgA", role: Role.ORG_ADMIN };
const superAdmin: AuthUser = { userId: "s1", orgId: "raqib", role: Role.SUPER_ADMIN };

function makePrisma() {
  const user = {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  };
  return { prisma: { db: { user } } as unknown as PrismaService, user };
}

describe("UsersService — tenant isolation (M1 acceptance)", () => {
  let svc: UsersService;
  let mock: ReturnType<typeof makePrisma>;

  beforeEach(() => {
    mock = makePrisma();
    svc = new UsersService(mock.prisma);
  });

  it("returns NotFound when an ORG_ADMIN reads a user in another org", async () => {
    mock.user.findUnique.mockResolvedValue({ id: "x", orgId: "orgB" });
    await expect(svc.get(orgAdminA, "x")).rejects.toBeInstanceOf(NotFoundException);
  });

  it("allows an ORG_ADMIN to read a user in their own org", async () => {
    mock.user.findUnique.mockResolvedValue({
      id: "x",
      orgId: "orgA",
      fullName: "Ali",
      pinHash: "secret",
      passwordHash: "secret",
    });
    const res = await svc.get(orgAdminA, "x");
    expect(res).not.toHaveProperty("pinHash");
    expect(res).not.toHaveProperty("passwordHash");
  });

  it("lets SUPER_ADMIN read across orgs", async () => {
    mock.user.findUnique.mockResolvedValue({ id: "x", orgId: "orgB" });
    await expect(svc.get(superAdmin, "x")).resolves.toBeTruthy();
  });

  it("rejects creating a user in another org", async () => {
    await expect(
      svc.create(orgAdminA, {
        role: Role.FOREMAN,
        fullName: "New",
        fullNameAr: "جديد",
        phone: "+9647700000009",
        orgId: "orgB",
      } as never),
    ).rejects.toThrow();
    expect(mock.user.create).not.toHaveBeenCalled();
  });

  it("hashes the PIN and connects the actor's org on create", async () => {
    mock.user.create.mockImplementation((args: { data: { org: { connect: { id: string } }; pinHash: string | null } }) => args.data);
    const data = (await svc.create(orgAdminA, {
      role: Role.FOREMAN,
      fullName: "Ali",
      fullNameAr: "علي",
      phone: "+9647700000010",
      pin: "123456",
    } as never)) as unknown as { org: { connect: { id: string } }; pinHash: string };
    expect(data.org.connect.id).toBe("orgA");
    expect(data.pinHash).toMatch(/^\$2[aby]\$/); // bcrypt hash
    expect(data.pinHash).not.toBe("123456");
  });
});
