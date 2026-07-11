import { describe, expect, it, vi } from "vitest";
import { HealthController } from "./health.controller";
import type { PrismaService } from "../prisma/prisma.service";

describe("HealthController", () => {
  it("reports ok with db up when the query succeeds", async () => {
    const prisma = {
      $queryRaw: vi.fn().mockResolvedValue([{ "?column?": 1 }]),
    } as unknown as PrismaService;

    const res = await new HealthController(prisma).check();
    expect(res.status).toBe("ok");
    expect(res.service).toBe("rasid-api");
    expect(res.db).toBe("up");
  });

  it("reports db down when the query throws", async () => {
    const prisma = {
      $queryRaw: vi.fn().mockRejectedValue(new Error("no db")),
    } as unknown as PrismaService;

    const res = await new HealthController(prisma).check();
    expect(res.status).toBe("ok");
    expect(res.db).toBe("down");
  });
});
