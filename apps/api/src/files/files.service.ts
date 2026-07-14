import { Injectable } from "@nestjs/common";
import type { File } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { StorageService, type PresignedUpload } from "../storage/storage.service";
import type { AuthUser } from "../common/auth-user";

@Injectable()
export class FilesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  /** Issue a pre-signed upload URL scoped to the caller's org. */
  presign(actor: AuthUser, mime: string, ext?: string): Promise<PresignedUpload> {
    const key = this.storage.buildKey(actor.orgId, ext ?? mime.split("/")[1] ?? "bin");
    return this.storage.presignUpload(key, mime);
  }

  /** Record an uploaded object as a File row (org-scoped). */
  register(
    actor: AuthUser,
    input: { key: string; mime: string; sizeBytes: number; sha256?: string },
  ): Promise<File> {
    return this.prisma.db.file.create({
      data: {
        orgId: actor.orgId,
        key: input.key,
        mime: input.mime,
        sizeBytes: input.sizeBytes,
        sha256: input.sha256,
        uploadedById: actor.userId,
      },
    });
  }

  /** Short-lived download URL for a stored object. */
  downloadUrl(key: string): Promise<string> {
    return this.storage.presignDownload(key);
  }
}
