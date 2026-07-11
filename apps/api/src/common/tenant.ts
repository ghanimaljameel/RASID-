import { ForbiddenException, NotFoundException } from "@nestjs/common";
import { Role } from "@prisma/client";
import type { AuthUser } from "./auth-user";

/** SUPER_ADMIN operates across all tenants (spec §4). */
export function isSuperAdmin(user: AuthUser): boolean {
  return user.role === Role.SUPER_ADMIN;
}

/**
 * Resolve the orgId a write should target. Non-super users are pinned to their
 * own org; if they explicitly request a different org it's a forbidden action.
 */
export function resolveWriteOrgId(user: AuthUser, requestedOrgId?: string): string {
  if (isSuperAdmin(user)) {
    if (!requestedOrgId) {
      throw new ForbiddenException("SUPER_ADMIN must specify orgId");
    }
    return requestedOrgId;
  }
  if (requestedOrgId && requestedOrgId !== user.orgId) {
    throw new ForbiddenException("Cannot act outside your organization");
  }
  return user.orgId;
}

/**
 * Guard a fetched resource against cross-tenant access. Throws NotFound (not
 * Forbidden) for other tenants so existence is never leaked. This is the
 * central check the isolation tests exercise (spec §4/§11 M1 acceptance).
 */
export function assertTenantAccess(user: AuthUser, resourceOrgId: string): void {
  if (isSuperAdmin(user)) return;
  if (resourceOrgId !== user.orgId) {
    throw new NotFoundException("Resource not found");
  }
}

/**
 * The orgId filter to apply to list/read queries. `undefined` for SUPER_ADMIN
 * (all orgs, optionally narrowed by an explicit filter the caller adds).
 */
export function readScope(user: AuthUser): { orgId?: string } {
  return isSuperAdmin(user) ? {} : { orgId: user.orgId };
}
