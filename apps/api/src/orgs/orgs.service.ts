import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import type { AuthUser } from "../common/auth-user";
import { assertTenantAccess, isSuperAdmin } from "../common/tenant";
import { CreateOrgDto, UpdateOrgDto } from "./dto/org.dto";

@Injectable()
export class OrgsService {
  constructor(private readonly prisma: PrismaService) {}

  create(dto: CreateOrgDto) {
    return this.prisma.db.org.create({ data: dto });
  }

  /** SUPER_ADMIN lists every org; others see only their own. */
  list(user: AuthUser) {
    if (isSuperAdmin(user)) {
      return this.prisma.db.org.findMany({ orderBy: { createdAt: "desc" } });
    }
    return this.prisma.db.org.findMany({ where: { id: user.orgId } });
  }

  async get(user: AuthUser, id: string) {
    const org = await this.prisma.db.org.findUnique({ where: { id } });
    if (!org) throw new NotFoundException("Org not found");
    assertTenantAccess(user, org.id);
    return org;
  }

  async update(user: AuthUser, id: string, dto: UpdateOrgDto) {
    await this.get(user, id); // tenant check + existence
    return this.prisma.db.org.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    const exists = await this.prisma.db.org.findUnique({ where: { id } });
    if (!exists) throw new NotFoundException("Org not found");
    return this.prisma.db.org.delete({ where: { id } });
  }
}
