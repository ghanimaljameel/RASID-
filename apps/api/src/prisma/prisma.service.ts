import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { PrismaClient } from "@prisma/client";

/**
 * Prisma client wrapper. Connects on module init and disconnects on shutdown.
 * Audit-log and tenant-scoping middleware attach here in later milestones
 * (spec §4, §5) — kept as the single DB entry point.
 */
@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);

  async onModuleInit(): Promise<void> {
    // Don't crash-loop the API when the DB is briefly unreachable; the
    // /health endpoint surfaces connectivity, and queries reconnect lazily.
    try {
      await this.$connect();
    } catch (err) {
      this.logger.warn(
        `Initial database connect failed; continuing (health will report db=down): ${String(err)}`,
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
