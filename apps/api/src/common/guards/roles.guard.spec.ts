import { ExecutionContext, ForbiddenException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { Role } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { RolesGuard } from "./roles.guard";
import type { AuthUser } from "../auth-user";

function ctxFor(user: AuthUser | undefined): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
    getHandler: () => ({}),
    getClass: () => ({}),
  } as unknown as ExecutionContext;
}

function guardRequiring(roles: Role[] | undefined): RolesGuard {
  const reflector = {
    getAllAndOverride: () => roles,
  } as unknown as Reflector;
  return new RolesGuard(reflector);
}

describe("RolesGuard", () => {
  it("allows when no roles are required", () => {
    const g = guardRequiring(undefined);
    expect(g.canActivate(ctxFor({ userId: "u", orgId: "o", role: Role.FOREMAN }))).toBe(true);
  });

  it("allows a matching role", () => {
    const g = guardRequiring([Role.ORG_ADMIN]);
    expect(g.canActivate(ctxFor({ userId: "u", orgId: "o", role: Role.ORG_ADMIN }))).toBe(true);
  });

  it("always allows SUPER_ADMIN", () => {
    const g = guardRequiring([Role.ORG_ADMIN]);
    expect(g.canActivate(ctxFor({ userId: "s", orgId: "o", role: Role.SUPER_ADMIN }))).toBe(true);
  });

  it("denies an insufficient role", () => {
    const g = guardRequiring([Role.ORG_ADMIN]);
    expect(() =>
      g.canActivate(ctxFor({ userId: "u", orgId: "o", role: Role.FOREMAN })),
    ).toThrow(ForbiddenException);
  });

  it("denies when there is no authenticated user", () => {
    const g = guardRequiring([Role.ORG_ADMIN]);
    expect(() => g.canActivate(ctxFor(undefined))).toThrow(ForbiddenException);
  });
});
