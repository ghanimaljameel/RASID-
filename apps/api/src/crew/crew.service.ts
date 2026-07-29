import { Injectable, NotFoundException } from "@nestjs/common";
import type { CrewMember } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { ProjectsService } from "../projects/projects.service";
import { assertZoneInProject } from "../common/zone-access";
import type { AuthUser } from "../common/auth-user";
import { CreateCrewDto, UpdateCrewDto } from "./dto/crew.dto";

@Injectable()
export class CrewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projects: ProjectsService,
  ) {}

  async create(actor: AuthUser, projectId: string, dto: CreateCrewDto) {
    await this.projects.assertAccess(actor, projectId);
    if (dto.zoneId) await assertZoneInProject(this.prisma, dto.zoneId, projectId);
    return this.prisma.db.crewMember.create({ data: { projectId, ...dto } });
  }

  async list(actor: AuthUser, projectId: string) {
    await this.projects.assertAccess(actor, projectId);
    return this.prisma.db.crewMember.findMany({
      where: { projectId },
      orderBy: { fullName: "asc" },
    });
  }

  async get(actor: AuthUser, id: string): Promise<CrewMember> {
    const member = await this.prisma.db.crewMember.findUnique({ where: { id } });
    if (!member) throw new NotFoundException("Crew member not found");
    await this.projects.assertAccess(actor, member.projectId);
    return member;
  }

  async update(actor: AuthUser, id: string, dto: UpdateCrewDto) {
    const member = await this.get(actor, id);
    if (dto.zoneId) await assertZoneInProject(this.prisma, dto.zoneId, member.projectId);
    return this.prisma.db.crewMember.update({ where: { id }, data: dto });
  }

  async remove(actor: AuthUser, id: string) {
    await this.get(actor, id);
    return this.prisma.db.crewMember.delete({ where: { id } });
  }
}
