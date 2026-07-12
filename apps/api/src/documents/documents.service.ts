import { Injectable, NotFoundException } from "@nestjs/common";
import { DocumentStatus, type Document } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { ProjectsService } from "../projects/projects.service";
import { FilesService } from "../files/files.service";
import type { AuthUser } from "../common/auth-user";
import {
  AddVersionDto,
  CreateDocumentDto,
  CreateFolderDto,
} from "./dto/document.dto";

@Injectable()
export class DocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projects: ProjectsService,
    private readonly files: FilesService,
  ) {}

  // ---- folders ----

  async createFolder(actor: AuthUser, projectId: string, dto: CreateFolderDto) {
    await this.projects.assertAccess(actor, projectId);
    return this.prisma.db.documentFolder.create({
      data: {
        projectId,
        name: dto.name,
        nameAr: dto.nameAr,
        parentId: dto.parentId,
        createdById: actor.userId,
      },
    });
  }

  async listFolders(actor: AuthUser, projectId: string) {
    await this.projects.assertAccess(actor, projectId);
    return this.prisma.db.documentFolder.findMany({
      where: { projectId },
      orderBy: { name: "asc" },
    });
  }

  // ---- documents ----

  async create(actor: AuthUser, projectId: string, dto: CreateDocumentDto) {
    await this.projects.assertAccess(actor, projectId);
    const file = await this.files.register(actor, dto.file);
    const doc = await this.prisma.db.document.create({
      data: {
        projectId,
        folderId: dto.folderId,
        number: dto.number,
        title: dto.title,
        category: dto.category,
        status: DocumentStatus.DRAFT,
        createdById: actor.userId,
        versions: {
          create: {
            versionNo: 1,
            fileId: file.id,
            uploadedById: actor.userId,
          },
        },
      },
      include: { versions: true },
    });
    const v1 = doc.versions[0]!;
    return this.prisma.db.document.update({
      where: { id: doc.id },
      data: { currentVersionId: v1.id },
    });
  }

  /** List with full-text-ish search on title/number (spec §6). */
  async list(
    actor: AuthUser,
    projectId: string,
    filter: { search?: string; category?: string; folderId?: string },
  ) {
    await this.projects.assertAccess(actor, projectId);
    return this.prisma.db.document.findMany({
      where: {
        projectId,
        ...(filter.category ? { category: filter.category as never } : {}),
        ...(filter.folderId ? { folderId: filter.folderId } : {}),
        ...(filter.search
          ? {
              OR: [
                { title: { contains: filter.search, mode: "insensitive" } },
                { number: { contains: filter.search, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: { updatedAt: "desc" },
      take: 200,
    });
  }

  async get(actor: AuthUser, id: string) {
    const doc = await this.load(actor, id);
    const [versions, flow] = await Promise.all([
      this.prisma.db.documentVersion.findMany({
        where: { documentId: id },
        orderBy: { versionNo: "desc" },
      }),
      this.prisma.db.approvalFlow.findUnique({ where: { documentId: id } }),
    ]);
    const current = versions.find((v) => v.id === doc.currentVersionId);
    const files = await this.prisma.db.file.findMany({
      where: { id: { in: versions.map((v) => v.fileId) } },
    });
    const keyById = new Map(files.map((f) => [f.id, f.key]));
    const currentUrl =
      current && keyById.has(current.fileId)
        ? await this.files.downloadUrl(keyById.get(current.fileId)!)
        : null;
    return { ...doc, versions, approvalFlow: flow, currentUrl };
  }

  async addVersion(actor: AuthUser, id: string, dto: AddVersionDto) {
    await this.load(actor, id); // tenant check
    const last = await this.prisma.db.documentVersion.findFirst({
      where: { documentId: id },
      orderBy: { versionNo: "desc" },
    });
    const file = await this.files.register(actor, dto.file);
    const version = await this.prisma.db.documentVersion.create({
      data: {
        documentId: id,
        versionNo: (last?.versionNo ?? 0) + 1,
        fileId: file.id,
        uploadedById: actor.userId,
        note: dto.note,
      },
    });
    // A new version supersedes: reset to DRAFT so it is re-approved.
    return this.prisma.db.document.update({
      where: { id },
      data: { currentVersionId: version.id, status: DocumentStatus.DRAFT },
    });
  }

  private async load(actor: AuthUser, id: string): Promise<Document> {
    const doc = await this.prisma.db.document.findUnique({ where: { id } });
    if (!doc) throw new NotFoundException("Document not found");
    await this.projects.assertAccess(actor, doc.projectId);
    return doc;
  }
}
