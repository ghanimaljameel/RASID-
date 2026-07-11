import { UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { Role } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthService } from "./auth.service";
import { hashSecret } from "../common/crypto";
import type { PrismaService } from "../prisma/prisma.service";
import type { ConfigService } from "@nestjs/config";

const config = {
  getOrThrow: (k: string) =>
    k === "JWT_ACCESS_SECRET" ? "access-secret" : "refresh-secret",
  get: (k: string) => (k === "JWT_ACCESS_TTL" ? "15m" : "30d"),
} as unknown as ConfigService;

function makePrisma() {
  const user = { findUnique: vi.fn(), update: vi.fn() };
  return { prisma: { db: { user } } as unknown as PrismaService, user };
}

describe("AuthService", () => {
  let svc: AuthService;
  let mock: ReturnType<typeof makePrisma>;
  const jwt = new JwtService({});

  beforeEach(() => {
    mock = makePrisma();
    svc = new AuthService(mock.prisma, jwt, config);
  });

  it("issues tokens on valid web login", async () => {
    mock.user.findUnique.mockResolvedValue({
      id: "u1",
      orgId: "orgA",
      role: Role.ORG_ADMIN,
      isActive: true,
      passwordHash: await hashSecret("owner1234"),
      tokenVersion: 0,
      fullName: "Owner",
      fullNameAr: "مالك",
      locale: "ar",
    });
    const res = await svc.loginWeb("owner@karbala.iq", "owner1234");
    expect(res.accessToken).toBeTruthy();
    expect(res.refreshToken).toBeTruthy();
    expect(res.user.orgId).toBe("orgA");
  });

  it("rejects a wrong password", async () => {
    mock.user.findUnique.mockResolvedValue({
      id: "u1",
      isActive: true,
      passwordHash: await hashSecret("correct"),
    });
    await expect(svc.loginWeb("x@y.z", "wrong")).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it("rejects field login with a bad PIN", async () => {
    mock.user.findUnique.mockResolvedValue({
      id: "u2",
      isActive: true,
      pinHash: await hashSecret("123456"),
    });
    await expect(svc.loginField("+964770", "000000")).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it("rejects a refresh token whose tokenVersion is stale", async () => {
    const refreshToken = await jwt.signAsync(
      { sub: "u1", tv: 0 },
      { secret: "refresh-secret" },
    );
    // user has since logged out → tokenVersion bumped to 1
    mock.user.findUnique.mockResolvedValue({
      id: "u1",
      isActive: true,
      tokenVersion: 1,
    });
    await expect(svc.refresh(refreshToken)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it("accepts a refresh token with matching tokenVersion", async () => {
    const refreshToken = await jwt.signAsync(
      { sub: "u1", tv: 3 },
      { secret: "refresh-secret" },
    );
    mock.user.findUnique.mockResolvedValue({
      id: "u1",
      orgId: "orgA",
      role: Role.FOREMAN,
      isActive: true,
      tokenVersion: 3,
      fullName: "Ali",
      fullNameAr: "علي",
      locale: "ar",
    });
    await expect(svc.refresh(refreshToken)).resolves.toHaveProperty("accessToken");
  });

  it("bumps tokenVersion on logout", async () => {
    await svc.logout("u1");
    expect(mock.user.update).toHaveBeenCalledWith({
      where: { id: "u1" },
      data: { tokenVersion: { increment: 1 } },
    });
  });
});
