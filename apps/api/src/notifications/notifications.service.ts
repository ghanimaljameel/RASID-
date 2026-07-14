import { Inject, Injectable } from "@nestjs/common";
import { Role } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { PUSH_PROVIDER, type PushProvider } from "./push.provider";

export interface NotificationPayload {
  type: string;
  title: string;
  titleAr: string;
  body: string;
  bodyAr: string;
  data?: Record<string, unknown>;
}

/**
 * Durable in-app notifications (spec §5) + push delivery (spec §2/§6, M9).
 * Each target gets a Notification row; users with an fcmToken also get a push
 * (in their locale) and the row is marked sentPush on success.
 */
@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(PUSH_PROVIDER) private readonly push: PushProvider,
  ) {}

  async notifyUsers(userIds: string[], p: NotificationPayload): Promise<number> {
    if (userIds.length === 0) return 0;
    const users = await this.prisma.db.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, fcmToken: true, locale: true },
    });

    for (const user of users) {
      let sentPush = false;
      if (user.fcmToken) {
        const ar = user.locale === "ar";
        sentPush = await this.push.send({
          token: user.fcmToken,
          title: ar ? p.titleAr : p.title,
          body: ar ? p.bodyAr : p.body,
          data: p.data,
        });
      }
      await this.prisma.db.notification.create({
        data: {
          userId: user.id,
          type: p.type,
          title: p.title,
          titleAr: p.titleAr,
          body: p.body,
          bodyAr: p.bodyAr,
          data: p.data ?? {},
          sentPush,
        },
      });
    }
    return users.length;
  }

  /** Notify every active user holding one of the roles in the org. */
  async notifyRoles(
    orgId: string,
    roles: Role[],
    p: NotificationPayload,
  ): Promise<string[]> {
    const users = await this.prisma.db.user.findMany({
      where: { orgId, role: { in: roles }, isActive: true },
      select: { id: true },
    });
    const ids = users.map((u) => u.id);
    await this.notifyUsers(ids, p);
    return ids;
  }

  // ---- notification center (M9) ----

  list(userId: string, unreadOnly = false) {
    return this.prisma.db.notification.findMany({
      where: { userId, ...(unreadOnly ? { readAt: null } : {}) },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
  }

  async markRead(userId: string, id: string) {
    // updateMany so a foreign id silently no-ops instead of leaking existence.
    await this.prisma.db.notification.updateMany({
      where: { id, userId, readAt: null },
      data: { readAt: new Date() },
    });
    return this.prisma.db.notification.findFirst({ where: { id, userId } });
  }

  async markAllRead(userId: string): Promise<number> {
    const res = await this.prisma.db.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
    return res.count;
  }

  async registerFcmToken(userId: string, token: string): Promise<void> {
    await this.prisma.db.user.update({
      where: { id: userId },
      data: { fcmToken: token },
    });
  }
}
