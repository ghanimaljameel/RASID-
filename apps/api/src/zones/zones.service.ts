import { Injectable, NotFoundException } from "@nestjs/common";
import type { Zone } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { ProjectsService } from "../projects/projects.service";
import type { AuthUser } from "../common/auth-user";
import { CreateZoneDto, UpdateZoneDto } from "./dto/zone.dto";

@Injectable()
export class ZonesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projects: ProjectsService,
  ) {}

  async create(actor: AuthUser, projectId: string, dto: CreateZoneDto) {
    await this.projects.assertAccess(actor, projectId);
    return this.prisma.db.zone.create({ data: { projectId, ...dto } });
  }

  async list(actor: AuthUser, projectId: string) {
    await this.projects.assertAccess(actor, projectId);
    return this.prisma.db.zone.findMany({
      where: { projectId },
      orderBy: { sortOrder: "asc" },
    });
  }

  async get(actor: AuthUser, id: string): Promise<Zone> {
    const zone = await this.prisma.db.zone.findUnique({ where: { id } });
    if (!zone) throw new NotFoundException("Zone not found");
    await this.projects.assertAccess(actor, zone.projectId); // tenant check
    return zone;
  }

  async update(actor: AuthUser, id: string, dto: UpdateZoneDto) {
    await this.get(actor, id);
    return this.prisma.db.zone.update({ where: { id }, data: dto });
  }

  async remove(actor: AuthUser, id: string) {
    await this.get(actor, id);
    return this.prisma.db.zone.delete({ where: { id } });
  }
}
