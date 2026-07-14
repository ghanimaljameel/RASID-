import { ForbiddenException, NotFoundException } from "@nestjs/common";
import { Role } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  assertTenantAccess,
  isSuperAdmin,
  readScope,
  resolveWriteOrgId,
} from "./tenant";
import type { AuthUser } from "./auth-user";

const orgAdminA: AuthUser = { userId: "u1", orgId: "orgA", role: Role.ORG_ADMIN };
const superAdmin: AuthUser = { userId: "s1", orgId: "raqib", role: Role.SUPER_ADMIN };

describe("tenant isolation helpers", () => {
  it("blocks cross-tenant access with NotFound (no existence leak)", () => {
    expect(() => assertTenantAccess(orgAdminA, "orgB")).toThrow(NotFoundException);
  });

  it("allows same-tenant access", () => {
    expect(() => assertTenantAccess(orgAdminA, "orgA")).not.toThrow();
  });

  it("lets SUPER_ADMIN reach any tenant", () => {
    expect(() => assertTenantAccess(superAdmin, "orgB")).not.toThrow();
    expect(isSuperAdmin(superAdmin)).toBe(true);
  });

  it("pins non-super writes to the actor's org", () => {
    expect(resolveWriteOrgId(orgAdminA)).toBe("orgA");
    expect(resolveWriteOrgId(orgAdminA, "orgA")).toBe("orgA");
  });

  it("forbids a non-super user writing into another org", () => {
    expect(() => resolveWriteOrgId(orgAdminA, "orgB")).toThrow(ForbiddenException);
  });

  it("requires SUPER_ADMIN to name a target org for writes", () => {
    expect(() => resolveWriteOrgId(superAdmin)).toThrow(ForbiddenException);
    expect(resolveWriteOrgId(superAdmin, "orgB")).toBe("orgB");
  });

  it("scopes reads to own org for non-super, all orgs for super", () => {
    expect(readScope(orgAdminA)).toEqual({ orgId: "orgA" });
    expect(readScope(superAdmin)).toEqual({});
  });
});
