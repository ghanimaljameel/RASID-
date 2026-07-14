import { describe, expect, it, vi } from "vitest";
import { NotificationsService } from "./notifications.service";
import { LogPushProvider } from "./push.provider";
import type { PrismaService } from "../prisma/prisma.service";

function setup(users: { id: string; fcmToken: string | null; locale: string }[]) {
  const created: Record<string, unknown>[] = [];
  const prisma = {
    db: {
      user: {
        findMany: vi.fn().mockResolvedValue(users),
        update: vi.fn(),
      },
      notification: {
        create: vi.fn().mockImplementation((a: { data: Record<string, unknown> }) => {
          created.push(a.data);
          return a.data;
        }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        findFirst: vi.fn(),
        findMany: vi.fn(),
      },
    },
  } as unknown as PrismaService;
  const push = new LogPushProvider();
  return { svc: new NotificationsService(prisma, push), push, created };
}

const payload = {
  type: "permit.approved",
  title: "Permit approved",
  titleAr: "تمت الموافقة على التصريح",
  body: "HW-118",
  bodyAr: "HW-118",
};

describe("NotificationsService push delivery (M9)", () => {
  it("pushes to users with an fcmToken and marks sentPush", async () => {
    const { svc, push, created } = setup([
      { id: "u1", fcmToken: "tok-abc-123456", locale: "ar" },
      { id: "u2", fcmToken: null, locale: "en" },
    ]);
    await svc.notifyUsers(["u1", "u2"], payload);

    expect(push.sent).toHaveLength(1);
    expect(push.sent[0]?.token).toBe("tok-abc-123456");
    expect(created.find((c) => c.userId === "u1")?.sentPush).toBe(true);
    expect(created.find((c) => c.userId === "u2")?.sentPush).toBe(false);
  });

  it("localizes the push to the user's locale (ar)", async () => {
    const { svc, push } = setup([{ id: "u1", fcmToken: "tok-abc-123456", locale: "ar" }]);
    await svc.notifyUsers(["u1"], payload);
    expect(push.sent[0]?.title).toBe("تمت الموافقة على التصريح");
  });
});
