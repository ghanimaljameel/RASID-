import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Role, TaskStatus, type Task } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { ProjectsService } from "../projects/projects.service";
import type { AuthUser } from "../common/auth-user";
import { CreateTaskDto, UpdateTaskDto } from "./dto/task.dto";

const TASK_MANAGERS: Role[] = [
  Role.SUPER_ADMIN,
  Role.ORG_ADMIN,
  Role.PROJECT_MANAGER,
  Role.SITE_ENGINEER,
];

const withRefs = {
  zone: { select: { id: true, name: true, nameAr: true } },
  project: { select: { id: true, name: true, nameAr: true } },
} as const;

@Injectable()
export class TasksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projects: ProjectsService,
  ) {}

  async create(actor: AuthUser, projectId: string, dto: CreateTaskDto) {
    const project = await this.projects.assertAccess(actor, projectId);
    await this.assertZoneInProject(dto.zoneId, projectId);
    await this.assertAssigneeInOrg(dto.assigneeId, project.orgId);

    return this.prisma.db.task.create({
      data: {
        projectId,
        zoneId: dto.zoneId,
        title: dto.title,
        titleAr: dto.titleAr,
        description: dto.description,
        priority: dto.priority,
        assigneeId: dto.assigneeId,
        dueAt: dto.dueAt ? new Date(dto.dueAt) : undefined,
        createdById: actor.userId,
      },
      include: withRefs,
    });
  }

  async list(actor: AuthUser, projectId: string, status?: TaskStatus) {
    await this.projects.assertAccess(actor, projectId);
    return this.prisma.db.task.findMany({
      where: { projectId, ...(status ? { status } : {}) },
      include: withRefs,
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    });
  }

  /** Tasks assigned to the caller — powers the field-app Home list (spec §7). */
  listMine(actor: AuthUser, status?: TaskStatus) {
    return this.prisma.db.task.findMany({
      where: { assigneeId: actor.userId, ...(status ? { status } : {}) },
      include: withRefs,
      orderBy: [{ status: "asc" }, { dueAt: "asc" }],
    });
  }

  async get(actor: AuthUser, id: string): Promise<Task> {
    const task = await this.prisma.db.task.findUnique({
      where: { id },
      include: withRefs,
    });
    if (!task) throw new NotFoundException("Task not found");
    await this.projects.assertAccess(actor, task.projectId);
    return task;
  }

  async update(actor: AuthUser, id: string, dto: UpdateTaskDto) {
    const task = await this.get(actor, id);
    const project = await this.projects.assertAccess(actor, task.projectId);
    if (dto.zoneId) await this.assertZoneInProject(dto.zoneId, task.projectId);
    if (dto.assigneeId) await this.assertAssigneeInOrg(dto.assigneeId, project.orgId);
    return this.prisma.db.task.update({
      where: { id },
      data: {
        title: dto.title,
        titleAr: dto.titleAr,
        description: dto.description,
        priority: dto.priority,
        zoneId: dto.zoneId,
        assigneeId: dto.assigneeId,
        dueAt: dto.dueAt ? new Date(dto.dueAt) : undefined,
      },
      include: withRefs,
    });
  }

  async remove(actor: AuthUser, id: string) {
    await this.get(actor, id);
    return this.prisma.db.task.delete({ where: { id } });
  }

  /** Foreman marks a task done (assignee or a task manager). OPEN → DONE. */
  async complete(actor: AuthUser, id: string) {
    const task = await this.get(actor, id);
    const isManager = TASK_MANAGERS.includes(actor.role);
    if (!isManager && task.assigneeId !== actor.userId) {
      throw new ForbiddenException("Only the assignee can complete this task");
    }
    if (task.status !== TaskStatus.OPEN) {
      throw new BadRequestException(`Cannot complete a ${task.status} task`);
    }
    return this.prisma.db.task.update({
      where: { id },
      data: { status: TaskStatus.DONE, completedAt: new Date() },
      include: withRefs,
    });
  }

  /** Site engineer / PM verifies completed work. DONE → VERIFIED. */
  async verify(actor: AuthUser, id: string) {
    const task = await this.get(actor, id);
    if (task.status !== TaskStatus.DONE) {
      throw new BadRequestException(`Cannot verify a ${task.status} task`);
    }
    return this.prisma.db.task.update({
      where: { id },
      data: { status: TaskStatus.VERIFIED, verifiedById: actor.userId },
      include: withRefs,
    });
  }

  private async assertZoneInProject(zoneId: string, projectId: string) {
    const zone = await this.prisma.db.zone.findUnique({ where: { id: zoneId } });
    if (!zone || zone.projectId !== projectId) {
      throw new BadRequestException("Zone does not belong to this project");
    }
  }

  private async assertAssigneeInOrg(assigneeId: string, orgId: string) {
    const assignee = await this.prisma.db.user.findUnique({
      where: { id: assigneeId },
      select: { orgId: true },
    });
    if (!assignee || assignee.orgId !== orgId) {
      throw new BadRequestException("Assignee must be a user in the project's organization");
    }
  }
}
