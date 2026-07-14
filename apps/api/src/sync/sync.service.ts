import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { TasksService } from "../tasks/tasks.service";
import { DailyLogsService } from "../daily-logs/daily-logs.service";
import { SosService } from "../sos/sos.service";
import { ObservationsService } from "../observations/observations.service";
import { readScope } from "../common/tenant";
import type { AuthUser } from "../common/auth-user";
import type { SyncOpDto } from "./dto/sync.dto";

export type OpStatus = "applied" | "duplicate" | "conflict" | "error";
export interface OpResult {
  opId: string;
  status: OpStatus;
  entityId?: string;
  error?: string;
}

@Injectable()
export class SyncService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tasks: TasksService,
    private readonly dailyLogs: DailyLogsService,
    private readonly sos: SosService,
    private readonly observations: ObservationsService,
  ) {}

  /**
   * Apply a batch of outbox ops (spec §9). SOS ops go first; each op is applied
   * at most once per user via the SyncOp ledger (idempotent). One failing op
   * never fails the batch — every op yields a result.
   */
  async push(actor: AuthUser, ops: SyncOpDto[]): Promise<{ results: OpResult[] }> {
    const ordered = [...ops].sort((a, b) => {
      if ((a.entity === "sos") !== (b.entity === "sos")) {
        return a.entity === "sos" ? -1 : 1;
      }
      return a.clientCreatedAt.localeCompare(b.clientCreatedAt);
    });

    const results: OpResult[] = [];
    for (const op of ordered) {
      results.push(await this.applyOnce(actor, op));
    }
    return { results };
  }

  private async applyOnce(actor: AuthUser, op: SyncOpDto): Promise<OpResult> {
    const existing = await this.prisma.db.syncOp.findUnique({
      where: { userId_opId: { userId: actor.userId, opId: op.opId } },
    });
    if (existing) {
      return {
        opId: op.opId,
        status: existing.status as OpStatus,
        entityId: existing.entityId ?? undefined,
      };
    }

    const result = await this.dispatch(actor, op);

    try {
      await this.prisma.db.syncOp.create({
        data: {
          userId: actor.userId,
          opId: op.opId,
          entity: op.entity,
          action: op.action,
          status: result.status,
          entityId: result.entityId,
          result: (result.error ? { error: result.error } : {}) as Prisma.InputJsonValue,
        },
      });
    } catch {
      // Concurrent duplicate push — the first write wins; report duplicate.
      return { opId: op.opId, status: "duplicate", entityId: result.entityId };
    }
    return result;
  }

  private async dispatch(actor: AuthUser, op: SyncOpDto): Promise<OpResult> {
    const key = `${op.entity}.${op.action}`;
    const data = (op.data ?? {}) as Record<string, unknown>;
    try {
      switch (key) {
        case "task.complete": {
          await this.tasks.complete(actor, op.id);
          return { opId: op.opId, status: "applied", entityId: op.id };
        }
        case "dailyLog.create": {
          if (!op.projectId) throw new BadRequestException("projectId required");
          const log = await this.dailyLogs.create(
            actor,
            op.projectId,
            data as never,
            op.id,
          );
          return { opId: op.opId, status: "applied", entityId: log.id };
        }
        case "dailyLog.update": {
          await this.dailyLogs.update(actor, op.id, data as never);
          return { opId: op.opId, status: "applied", entityId: op.id };
        }
        case "dailyLog.submit": {
          await this.dailyLogs.submit(actor, op.id);
          return { opId: op.opId, status: "applied", entityId: op.id };
        }
        case "dailyLogPhoto.attach": {
          const photo = await this.dailyLogs.attachPhoto(
            actor,
            String(data.dailyLogId),
            data as never,
          );
          return { opId: op.opId, status: "applied", entityId: photo.id };
        }
        case "sos.create": {
          if (!op.projectId) throw new BadRequestException("projectId required");
          // SOS keeps its original raise time even when replayed on reconnect.
          const alert = await this.sos.raise(
            actor,
            op.projectId,
            { ...(data as object), raisedAt: new Date(op.clientCreatedAt) },
            op.id,
          );
          return { opId: op.opId, status: "applied", entityId: alert.id };
        }
        case "observation.create": {
          if (!op.projectId) throw new BadRequestException("projectId required");
          const obs = await this.observations.raise(actor, op.projectId, data as never);
          return { opId: op.opId, status: "applied", entityId: obs.id };
        }
        default:
          return { opId: op.opId, status: "error", error: `unsupported op ${key}` };
      }
    } catch (err) {
      return this.mapError(op, key, err);
    }
  }

  /**
   * Translate service errors into sync outcomes:
   * - illegal transition (already advanced) → duplicate for idempotent actions,
   *   conflict for content edits (server wins on status, spec §9)
   * - authorization / not-found → conflict (client should re-pull)
   */
  private mapError(op: SyncOpDto, key: string, err: unknown): OpResult {
    if (err instanceof BadRequestException) {
      const idempotent = key === "task.complete" || key === "dailyLog.submit";
      return {
        opId: op.opId,
        status: idempotent ? "duplicate" : "conflict",
        entityId: op.id,
      };
    }
    if (err instanceof ForbiddenException || err instanceof NotFoundException) {
      return { opId: op.opId, status: "conflict", entityId: op.id };
    }
    return {
      opId: op.opId,
      status: "error",
      error: err instanceof Error ? err.message : String(err),
    };
  }

  /** Return the user's scoped changes since the cursor and a new cursor. */
  async pull(actor: AuthUser, deviceId: string, since?: string) {
    const sinceDate = since ? new Date(since) : new Date(0);
    const now = new Date();

    const scope = readScope(actor);
    const projects = await this.prisma.db.project.findMany({
      where: { ...scope, updatedAt: { gt: sinceDate } },
    });
    const projectIds = (
      await this.prisma.db.project.findMany({ where: scope, select: { id: true } })
    ).map((p) => p.id);

    const [zones, crew, tasks, dailyLogs] = await Promise.all([
      this.prisma.db.zone.findMany({
        where: { projectId: { in: projectIds }, updatedAt: { gt: sinceDate } },
      }),
      this.prisma.db.crewMember.findMany({
        where: { projectId: { in: projectIds }, updatedAt: { gt: sinceDate } },
      }),
      this.prisma.db.task.findMany({
        where: { assigneeId: actor.userId, updatedAt: { gt: sinceDate } },
        include: {
          zone: { select: { id: true, name: true, nameAr: true } },
          project: { select: { id: true, name: true, nameAr: true } },
        },
      }),
      this.prisma.db.dailyLog.findMany({
        where: { foremanId: actor.userId, updatedAt: { gt: sinceDate } },
      }),
    ]);

    await this.prisma.db.syncCursor.upsert({
      where: { userId_deviceId: { userId: actor.userId, deviceId } },
      update: { lastPulledAt: now },
      create: { userId: actor.userId, deviceId, lastPulledAt: now },
    });

    return {
      cursor: now.toISOString(),
      changes: { projects, zones, crew, tasks, dailyLogs },
    };
  }
}
