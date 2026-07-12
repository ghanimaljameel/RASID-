import { Injectable, NotFoundException } from "@nestjs/common";
import { RfiStatus, type Rfi } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { ProjectsService } from "../projects/projects.service";
import type { AuthUser } from "../common/auth-user";

export interface CreateRfiInput {
  question: string;
  assignedToOrg?: string;
  dueAt?: string;
}

function withOverdue(rfi: Rfi) {
  const overdue =
    rfi.status === RfiStatus.OPEN && !!rfi.dueAt && rfi.dueAt < new Date();
  return { ...rfi, overdue };
}

@Injectable()
export class RfisService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projects: ProjectsService,
  ) {}

  async create(actor: AuthUser, projectId: string, input: CreateRfiInput) {
    await this.projects.assertAccess(actor, projectId);
    const number = await this.nextNumber(projectId);
    const rfi = await this.prisma.db.rfi.create({
      data: {
        projectId,
        number,
        question: input.question,
        raisedById: actor.userId,
        assignedToOrg: input.assignedToOrg,
        dueAt: input.dueAt ? new Date(input.dueAt) : undefined,
        status: RfiStatus.OPEN,
      },
    });
    return withOverdue(rfi);
  }

  async list(actor: AuthUser, projectId: string, status?: RfiStatus) {
    await this.projects.assertAccess(actor, projectId);
    const rows = await this.prisma.db.rfi.findMany({
      where: { projectId, ...(status ? { status } : {}) },
      orderBy: { createdAt: "desc" },
    });
    return rows.map(withOverdue);
  }

  async get(actor: AuthUser, id: string) {
    return withOverdue(await this.load(actor, id));
  }

  async answer(actor: AuthUser, id: string, answer: string) {
    await this.load(actor, id);
    const rfi = await this.prisma.db.rfi.update({
      where: { id },
      data: { answer, answeredAt: new Date(), status: RfiStatus.ANSWERED },
    });
    return withOverdue(rfi);
  }

  async close(actor: AuthUser, id: string) {
    await this.load(actor, id);
    const rfi = await this.prisma.db.rfi.update({
      where: { id },
      data: { status: RfiStatus.CLOSED },
    });
    return withOverdue(rfi);
  }

  private async load(actor: AuthUser, id: string): Promise<Rfi> {
    const rfi = await this.prisma.db.rfi.findUnique({ where: { id } });
    if (!rfi) throw new NotFoundException("RFI not found");
    await this.projects.assertAccess(actor, rfi.projectId);
    return rfi;
  }

  private async nextNumber(projectId: string): Promise<string> {
    const count = await this.prisma.db.rfi.count({ where: { projectId } });
    return `RFI-${String(count + 1).padStart(4, "0")}`;
  }
}
