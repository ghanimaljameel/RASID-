import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { PrismaClient } from "@prisma/client";
import { auditExtension } from "./audit.extension";

/**
 * Prisma access. Extends PrismaClient for lifecycle + raw queries; `db` is the
 * audited client (see audit.extension) and is the interface application code
 * should use for model reads/writes so every mutation is recorded (spec §5).
 * Tenant-scoping helpers live in TenantService (spec §4).
 */
@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);

  /** Audited client — use this for all model operations. */
  readonly db = this.$extends(auditExtension(this));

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
