import { Inject, Injectable, Logger, NotFoundException } from "@nestjs/common";
import { Prisma, Role } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { ProjectsService } from "../projects/projects.service";
import { FilesService } from "../files/files.service";
import { StorageService } from "../storage/storage.service";
import { NotificationsService } from "../notifications/notifications.service";
import { EmailService } from "../notifications/email.provider";
import { ReportBuilder } from "./report.builder";
import { buildDocx } from "./report.docx";
import { buildHtml } from "./report.html";
import { PDF_CONVERTER, type PdfConverter } from "./pdf.converter";
import type { AuthUser } from "../common/auth-user";

const DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

@Injectable()
export class ReportsService {
  private readonly logger = new Logger(ReportsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly projects: ProjectsService,
    private readonly files: FilesService,
    private readonly storage: StorageService,
    private readonly notifications: NotificationsService,
    private readonly email: EmailService,
    private readonly builder: ReportBuilder,
    @Inject(PDF_CONVERTER) private readonly pdf: PdfConverter,
  ) {}

  /** Generate the monthly docx + pdf, store both, record a ReportRun (spec §8.5). */
  async generateMonthly(
    actor: AuthUser,
    projectId: string,
    period: string,
    lookAhead: string[] = [],
  ) {
    const project = await this.projects.assertAccess(actor, projectId);
    const model = await this.builder.build(projectId, period, lookAhead);

    const docx = await buildDocx(model);
    const docxKey = this.storage.buildKey(actor.orgId, "docx");
    await this.storage.putBuffer(docxKey, docx, DOCX_MIME);
    const docxFile = await this.files.register(actor, {
      key: docxKey,
      mime: DOCX_MIME,
      sizeBytes: docx.length,
    });

    let pdfFileId: string | undefined;
    try {
      const pdf = await this.pdf.htmlToPdf(buildHtml(model));
      const pdfKey = this.storage.buildKey(actor.orgId, "pdf");
      await this.storage.putBuffer(pdfKey, pdf, "application/pdf");
      const pdfFile = await this.files.register(actor, {
        key: pdfKey,
        mime: "application/pdf",
        sizeBytes: pdf.length,
      });
      pdfFileId = pdfFile.id;
    } catch (err) {
      this.logger.warn(`PDF conversion failed; docx only. ${String(err)}`);
    }

    const run = await this.prisma.db.reportRun.create({
      data: {
        projectId,
        period,
        generatedById: actor.userId,
        docxFileId: docxFile.id,
        pdfFileId,
        stats: model.glance as unknown as Prisma.InputJsonValue,
      },
    });

    await this.notifications.notifyRoles(project.orgId, [Role.OWNER_VIEWER], {
      type: "report.ready",
      title: `Monthly report ready — ${period}`,
      titleAr: `التقرير الشهري جاهز — ${period}`,
      body: `The ${period} report for ${project.name} is available.`,
      bodyAr: `تقرير ${period} للمشروع ${project.nameAr} متاح الآن.`,
      data: { reportRunId: run.id },
    });

    // Email copy to OWNER_VIEWERs who have an address (spec §2 email adapter).
    const viewers = await this.prisma.db.user.findMany({
      where: { orgId: project.orgId, role: Role.OWNER_VIEWER, isActive: true, email: { not: null } },
      select: { email: true },
    });
    for (const v of viewers) {
      await this.email.send({
        to: v.email!,
        subject: `RASID monthly report — ${project.name} ${period}`,
        text: `The ${period} report for ${project.name} has been generated. Sign in to RASID Owner to download it.`,
      });
    }

    return run;
  }

  async list(actor: AuthUser, projectId: string) {
    await this.projects.assertAccess(actor, projectId);
    return this.prisma.db.reportRun.findMany({
      where: { projectId },
      orderBy: { createdAt: "desc" },
    });
  }

  async get(actor: AuthUser, id: string) {
    const run = await this.prisma.db.reportRun.findUnique({ where: { id } });
    if (!run) throw new NotFoundException("Report not found");
    await this.projects.assertAccess(actor, run.projectId);

    const fileIds = [run.docxFileId, run.pdfFileId].filter(Boolean) as string[];
    const files = await this.prisma.db.file.findMany({ where: { id: { in: fileIds } } });
    const keyById = new Map(files.map((f) => [f.id, f.key]));
    const url = async (id?: string | null) =>
      id && keyById.has(id) ? this.storage.presignDownload(keyById.get(id)!) : null;

    return {
      ...run,
      docxUrl: await url(run.docxFileId),
      pdfUrl: await url(run.pdfFileId),
    };
  }
}
