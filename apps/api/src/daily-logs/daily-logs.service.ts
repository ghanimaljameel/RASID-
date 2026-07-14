import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { DailyLogStatus, Role, type DailyLog } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { ProjectsService } from "../projects/projects.service";
import { FilesService } from "../files/files.service";
import { WeatherService } from "../weather/weather.service";
import type { AuthUser } from "../common/auth-user";
import {
  AttachPhotoDto,
  CreateDailyLogDto,
  UpdateDailyLogDto,
} from "./dto/daily-log.dto";

const MANAGERS: Role[] = [
  Role.SUPER_ADMIN,
  Role.ORG_ADMIN,
  Role.PROJECT_MANAGER,
  Role.SITE_ENGINEER,
];
const isManager = (r: Role) => MANAGERS.includes(r);

interface ListFilter {
  status?: DailyLogStatus;
  zoneId?: string;
  from?: string;
  to?: string;
}

@Injectable()
export class DailyLogsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projects: ProjectsService,
    private readonly files: FilesService,
    private readonly weather: WeatherService,
  ) {}

  async create(
    actor: AuthUser,
    projectId: string,
    dto: CreateDailyLogDto,
    id?: string,
  ) {
    const project = await this.projects.assertAccess(actor, projectId);
    await this.assertZoneInProject(dto.zoneId, projectId);

    const weather = await this.weather.current(
      dto.lat ?? project.lat,
      dto.lng ?? project.lng,
    );

    const data = {
      projectId,
      zoneId: dto.zoneId,
      foremanId: actor.userId,
      date: new Date(dto.date),
      headcount: dto.headcount,
      workDone: dto.workDone,
      workDoneAr: dto.workDoneAr,
      weather: weather ?? undefined,
      status: DailyLogStatus.DRAFT,
    };

    // Offline creates carry a client-generated id; upsert makes re-pushes
    // idempotent (spec §9: duplicate UUID = idempotent upsert).
    if (id) {
      return this.prisma.db.dailyLog.upsert({
        where: { id },
        update: {},
        create: { id, ...data },
      });
    }
    return this.prisma.db.dailyLog.create({ data });
  }

  async list(actor: AuthUser, projectId: string, filter: ListFilter) {
    await this.projects.assertAccess(actor, projectId);
    return this.prisma.db.dailyLog.findMany({
      where: {
        projectId,
        ...(filter.status ? { status: filter.status } : {}),
        ...(filter.zoneId ? { zoneId: filter.zoneId } : {}),
        ...(filter.from || filter.to
          ? {
              date: {
                ...(filter.from ? { gte: new Date(filter.from) } : {}),
                ...(filter.to ? { lte: new Date(filter.to) } : {}),
              },
            }
          : {}),
      },
      orderBy: { date: "desc" },
      include: { _count: { select: { photos: true } } },
    });
  }

  /** Full log with photos and short-lived download URLs. */
  async get(actor: AuthUser, id: string) {
    const log = await this.loadAccessible(actor, id);
    const photos = await this.prisma.db.dailyLogPhoto.findMany({
      where: { dailyLogId: id },
      orderBy: { takenAt: "asc" },
    });
    const files = await this.prisma.db.file.findMany({
      where: { id: { in: photos.map((p) => p.fileId) } },
    });
    const keyById = new Map(files.map((f) => [f.id, f.key]));
    const withUrls = await Promise.all(
      photos.map(async (p) => ({
        ...p,
        url: keyById.has(p.fileId)
          ? await this.files.downloadUrl(keyById.get(p.fileId)!)
          : null,
      })),
    );
    return { ...log, photos: withUrls };
  }

  async update(actor: AuthUser, id: string, dto: UpdateDailyLogDto) {
    const log = await this.loadAccessible(actor, id);
    this.assertEditable(actor, log);
    return this.prisma.db.dailyLog.update({ where: { id }, data: dto });
  }

  async attachPhoto(actor: AuthUser, id: string, dto: AttachPhotoDto) {
    const log = await this.loadAccessible(actor, id);
    this.assertEditable(actor, log);
    const file = await this.files.register(actor, {
      key: dto.key,
      mime: dto.mime,
      sizeBytes: dto.sizeBytes,
      sha256: dto.sha256,
    });
    return this.prisma.db.dailyLogPhoto.create({
      data: {
        dailyLogId: id,
        fileId: file.id,
        caption: dto.caption,
        takenAt: new Date(dto.takenAt),
        lat: dto.lat,
        lng: dto.lng,
      },
    });
  }

  async submit(actor: AuthUser, id: string) {
    const log = await this.loadAccessible(actor, id);
    this.assertEditable(actor, log);
    if (
      log.status !== DailyLogStatus.DRAFT &&
      log.status !== DailyLogStatus.RETURNED
    ) {
      throw new BadRequestException(`Cannot submit a ${log.status} log`);
    }
    return this.prisma.db.dailyLog.update({
      where: { id },
      data: {
        status: DailyLogStatus.SUBMITTED,
        submittedAt: new Date(),
        returnReason: null,
      },
    });
  }

  async approve(actor: AuthUser, id: string) {
    const log = await this.loadAccessible(actor, id);
    if (log.status !== DailyLogStatus.SUBMITTED) {
      throw new BadRequestException(`Cannot approve a ${log.status} log`);
    }
    return this.prisma.db.dailyLog.update({
      where: { id },
      data: { status: DailyLogStatus.APPROVED, approvedById: actor.userId },
    });
  }

  async returnToForeman(actor: AuthUser, id: string, reason: string) {
    const log = await this.loadAccessible(actor, id);
    if (log.status !== DailyLogStatus.SUBMITTED) {
      throw new BadRequestException(`Cannot return a ${log.status} log`);
    }
    return this.prisma.db.dailyLog.update({
      where: { id },
      data: { status: DailyLogStatus.RETURNED, returnReason: reason },
    });
  }

  private async loadAccessible(actor: AuthUser, id: string): Promise<DailyLog> {
    const log = await this.prisma.db.dailyLog.findUnique({ where: { id } });
    if (!log) throw new NotFoundException("Daily log not found");
    await this.projects.assertAccess(actor, log.projectId); // tenant check
    return log;
  }

  /** Editing/submitting requires the owning foreman or a manager, and an open state. */
  private assertEditable(actor: AuthUser, log: DailyLog): void {
    if (!isManager(actor.role) && log.foremanId !== actor.userId) {
      throw new ForbiddenException("Only the author can edit this log");
    }
    if (
      log.status === DailyLogStatus.SUBMITTED ||
      log.status === DailyLogStatus.APPROVED
    ) {
      throw new BadRequestException(`Log is ${log.status} and cannot be edited`);
    }
  }

  private async assertZoneInProject(zoneId: string, projectId: string) {
    const zone = await this.prisma.db.zone.findUnique({ where: { id: zoneId } });
    if (!zone || zone.projectId !== projectId) {
      throw new BadRequestException("Zone does not belong to this project");
    }
  }
}
