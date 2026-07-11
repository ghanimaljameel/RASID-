import { randomUUID } from "node:crypto";
import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  CreateBucketCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export interface PresignedUpload {
  key: string;
  uploadUrl: string;
  expiresIn: number;
}

/**
 * S3-compatible object storage (MinIO locally, any S3 in prod — spec §2).
 * Uploads use short-lived pre-signed PUT URLs so bytes go client→storage
 * directly; the API never proxies file contents. TTL ≤ 15 min (spec §10).
 */
@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name);
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly ttl: number;

  constructor(private readonly config: ConfigService) {
    this.bucket = config.get<string>("S3_BUCKET") ?? "rasid";
    this.ttl = Math.min(
      Number(config.get<string>("S3_PRESIGN_TTL_SECONDS") ?? 900),
      900,
    );
    this.client = new S3Client({
      region: config.get<string>("S3_REGION") ?? "us-east-1",
      endpoint: config.get<string>("S3_ENDPOINT"),
      forcePathStyle:
        (config.get<string>("S3_FORCE_PATH_STYLE") ?? "true") === "true",
      credentials: {
        accessKeyId: config.get<string>("S3_ACCESS_KEY") ?? "rasid",
        secretAccessKey: config.get<string>("S3_SECRET_KEY") ?? "rasidsecret",
      },
    });
  }

  async onModuleInit(): Promise<void> {
    await this.ensureBucket();
  }

  async ensureBucket(): Promise<void> {
    try {
      await this.client.send(new HeadBucketCommand({ Bucket: this.bucket }));
    } catch {
      try {
        await this.client.send(new CreateBucketCommand({ Bucket: this.bucket }));
        this.logger.log(`Created bucket ${this.bucket}`);
      } catch (err) {
        this.logger.warn(`Could not ensure bucket ${this.bucket}: ${String(err)}`);
      }
    }
  }

  /** Build an org-scoped object key. */
  buildKey(orgId: string, ext: string): string {
    const now = new Date();
    const yyyy = now.getUTCFullYear();
    const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
    const safeExt = ext.replace(/[^a-z0-9]/gi, "").slice(0, 8) || "bin";
    return `${orgId}/${yyyy}/${mm}/${randomUUID()}.${safeExt}`;
  }

  async presignUpload(key: string, contentType: string): Promise<PresignedUpload> {
    const url = await getSignedUrl(
      this.client,
      new PutObjectCommand({ Bucket: this.bucket, Key: key, ContentType: contentType }),
      { expiresIn: this.ttl },
    );
    return { key, uploadUrl: url, expiresIn: this.ttl };
  }

  presignDownload(key: string): Promise<string> {
    return getSignedUrl(
      this.client,
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
      { expiresIn: this.ttl },
    );
  }
}
