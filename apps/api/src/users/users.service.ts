import { Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { hashSecret } from "../common/crypto";
import type { AuthUser } from "../common/auth-user";
import { assertTenantAccess, readScope, resolveWriteOrgId } from "../common/tenant";
import {
  AssignRoleDto,
  CreateUserDto,
  UpdateUserDto,
} from "./dto/user.dto";

/** Fields safe to return — never expose pinHash / passwordHash. */
const SAFE_SELECT = {
  id: true,
  orgId: true,
  role: true,
  fullName: true,
  fullNameAr: true,
  phone: true,
  email: true,
  locale: true,
  isActive: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(actor: AuthUser, dto: CreateUserDto) {
    const orgId = resolveWriteOrgId(actor, dto.orgId);
    const data: Prisma.UserCreateInput = {
      org: { connect: { id: orgId } },
      role: dto.role,
      fullName: dto.fullName,
      fullNameAr: dto.fullNameAr,
      phone: dto.phone,
      email: dto.email,
      locale: dto.locale ?? "ar",
      passwordHash: dto.password ? await hashSecret(dto.password) : null,
      pinHash: dto.pin ? await hashSecret(dto.pin) : null,
    };
    return this.prisma.db.user.create({ data, select: SAFE_SELECT });
  }

  list(actor: AuthUser) {
    return this.prisma.db.user.findMany({
      where: readScope(actor),
      select: SAFE_SELECT,
      orderBy: { createdAt: "desc" },
    });
  }

  async get(actor: AuthUser, id: string) {
    const user = await this.prisma.db.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException("User not found");
    assertTenantAccess(actor, user.orgId); // 404 across tenants
    return this.strip(user);
  }

  async update(actor: AuthUser, id: string, dto: UpdateUserDto) {
    await this.assertAccess(actor, id);
    const data: Prisma.UserUpdateInput = {
      role: dto.role,
      fullName: dto.fullName,
      fullNameAr: dto.fullNameAr,
      phone: dto.phone,
      email: dto.email,
      locale: dto.locale,
      ...(dto.password ? { passwordHash: await hashSecret(dto.password) } : {}),
      ...(dto.pin ? { pinHash: await hashSecret(dto.pin) } : {}),
    };
    return this.prisma.db.user.update({ where: { id }, data, select: SAFE_SELECT });
  }

  async assignRole(actor: AuthUser, id: string, dto: AssignRoleDto) {
    await this.assertAccess(actor, id);
    return this.prisma.db.user.update({
      where: { id },
      data: { role: dto.role },
      select: SAFE_SELECT,
    });
  }

  async resetPin(actor: AuthUser, id: string, pin: string) {
    await this.assertAccess(actor, id);
    return this.prisma.db.user.update({
      where: { id },
      // New PIN invalidates existing refresh tokens.
      data: { pinHash: await hashSecret(pin), tokenVersion: { increment: 1 } },
      select: SAFE_SELECT,
    });
  }

  /** Soft delete: deactivate rather than drop, preserving audit history. */
  async deactivate(actor: AuthUser, id: string) {
    await this.assertAccess(actor, id);
    return this.prisma.db.user.update({
      where: { id },
      data: { isActive: false },
      select: SAFE_SELECT,
    });
  }

  private async assertAccess(actor: AuthUser, id: string): Promise<void> {
    const user = await this.prisma.db.user.findUnique({
      where: { id },
      select: { orgId: true },
    });
    if (!user) throw new NotFoundException("User not found");
    assertTenantAccess(actor, user.orgId);
  }

  private strip<T extends Record<string, unknown>>(user: T) {
    const { pinHash, passwordHash, tokenVersion, fcmToken, ...safe } = user;
    void pinHash;
    void passwordHash;
    void tokenVersion;
    void fcmToken;
    return safe;
  }
}
