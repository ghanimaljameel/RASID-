import { Injectable } from "@nestjs/common";
import { Role } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";

export interface NotificationPayload {
  type: string;
  title: string;
  titleAr: string;
  body: string;
  bodyAr: string;
  data?: Record<string, unknown>;
}

/**
 * Writes Notification rows (spec §5). FCM push delivery is wired in M9; this is
 * the durable in-app notification store and the target-resolution helper used
 * by permits/SOS.
 */
@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async notifyUsers(userIds: string[], p: NotificationPayload): Promise<number> {
    if (userIds.length === 0) return 0;
    await this.prisma.db.notification.createMany({
      data: userIds.map((userId) => ({
        userId,
        type: p.type,
        title: p.title,
        titleAr: p.titleAr,
        body: p.body,
        bodyAr: p.bodyAr,
        data: p.data ?? {},
      })),
    });
    return userIds.length;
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
}
