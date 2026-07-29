import { BadRequestException } from "@nestjs/common";
import type { PrismaService } from "../prisma/prisma.service";

/**
 * Guard that a client-supplied `zoneId` belongs to the project being written to.
 * Zones arrive from the REST API and the offline sync push alike, so without
 * this a caller could tag a resource (observation, permit, inspection, …) with
 * a zone from another project — or another org — an IDOR / cross-tenant
 * integrity gap. Reads go through `prisma.db` so the audit trail stays intact
 * (spec §5, §14 conventions).
 */
export async function assertZoneInProject(
  prisma: PrismaService,
  zoneId: string,
  projectId: string,
): Promise<void> {
  const zone = await prisma.db.zone.findUnique({ where: { id: zoneId } });
  if (!zone || zone.projectId !== projectId) {
    throw new BadRequestException("Zone does not belong to this project");
  }
}

/** Guard that an assignee is a user in the project's organization. */
export async function assertUserInOrg(
  prisma: PrismaService,
  userId: string,
  orgId: string,
): Promise<void> {
  const user = await prisma.db.user.findUnique({
    where: { id: userId },
    select: { orgId: true },
  });
  if (!user || user.orgId !== orgId) {
    throw new BadRequestException("User must belong to the project's organization");
  }
}
