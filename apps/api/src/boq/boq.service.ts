import {
  BadRequestException,
  Injectable,
  NotFoundException,
  PayloadTooLargeException,
} from "@nestjs/common";
import { BoqItemStatus, Prisma, type BoqItem } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { ProjectsService } from "../projects/projects.service";
import type { AuthUser } from "../common/auth-user";
import { assertTenantAccess, readScope } from "../common/tenant";
import { BoqClassifier, DEFAULT_OPTIONS, orness, type Classification } from "./engine/classifier";
import { exportItems, type ExportFormat } from "./engine/export";
import { BoqImportError, importBoq, type ImportSchema, type RawItem } from "./engine/importers";
import { REFERENCE_STRUCTURE, REFERENCE_VERSION, isValidPlacement } from "./engine/reference";
import { normalizeText } from "./engine/text";

export const MAX_FILE_BYTES = 15 * 1024 * 1024;
export const MAX_ITEMS = 20_000;
const PREVIEW_ITEMS = 300;
const MODEL_TTL_MS = 10 * 60_000;

export interface UploadInput {
  fileName: string;
  contentBase64: string;
  name?: string;
  schema?: unknown;
}

export interface ItemFilter {
  chapter?: string;
  subchapter?: string;
  maxConfidence?: number;
  status?: BoqItemStatus;
}

export interface SearchQuery {
  q?: string;
  chapter?: string;
  subchapter?: string;
  projectId?: string;
  unit?: string;
  minQuantity?: number;
  maxQuantity?: number;
  minRate?: number;
  maxRate?: number;
  page?: number;
  pageSize?: number;
}

/** Keep only the well-typed parts of a user-supplied import schema. */
export function sanitizeSchema(raw: unknown): ImportSchema | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Record<string, unknown>;
  const out: ImportSchema = {};
  const roles = ["code", "description", "unit", "quantity", "rate", "amount"] as const;
  const str = (v: unknown, max = 64) => (typeof v === "string" && v.trim() && v.length <= max ? v.trim() : undefined);
  if (r.table && typeof r.table === "object") {
    const t = r.table as Record<string, unknown>;
    const table: NonNullable<ImportSchema["table"]> = {};
    if (Array.isArray(t.sheets)) table.sheets = t.sheets.map((s) => str(s, 128)).filter((s): s is string => !!s).slice(0, 50);
    if (Number.isInteger(t.headerRow) && (t.headerRow as number) >= 0 && (t.headerRow as number) <= 1000) table.headerRow = t.headerRow as number;
    if (t.columns && typeof t.columns === "object") {
      const cols: Record<string, string | number> = {};
      for (const role of roles) {
        const v = (t.columns as Record<string, unknown>)[role];
        if (typeof v === "number" && Number.isInteger(v) && v > 0 && v <= 500) cols[role] = v;
        else if (typeof v === "string" && /^([A-Za-z]{1,3}|\d{1,3})$/.test(v.trim())) cols[role] = v.trim();
      }
      if (Object.keys(cols).length) table.columns = cols;
    }
    out.table = table;
  }
  if (r.xml && typeof r.xml === "object") {
    const x = r.xml as Record<string, unknown>;
    const fields: Record<string, string> = {};
    if (x.fields && typeof x.fields === "object") {
      for (const role of roles) {
        const v = str((x.fields as Record<string, unknown>)[role]);
        if (v) fields[role] = v;
      }
    }
    out.xml = {
      itemTag: str(x.itemTag),
      groupTag: str(x.groupTag),
      groupTitle: str(x.groupTitle),
      fields: Object.keys(fields).length ? fields : undefined,
    };
  }
  return out;
}

function decode(input: UploadInput): Buffer {
  const b64 = input.contentBase64.replace(/^data:[^,]*,/, "");
  const buf = Buffer.from(b64, "base64");
  if (buf.length === 0) throw new BadRequestException("Empty file");
  if (buf.length > MAX_FILE_BYTES) throw new PayloadTooLargeException(`File exceeds ${MAX_FILE_BYTES / 1024 / 1024} MB`);
  return buf;
}

interface CachedModel {
  clf: BoqClassifier;
  builtAt: number;
}

@Injectable()
export class BoqService {
  private readonly models = new Map<string, CachedModel>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly projects: ProjectsService,
  ) {}

  // ---------------------------------------------------------------------------
  // Classifier model (seed corpus + this org's validated placements)
  // ---------------------------------------------------------------------------

  private async model(orgId: string): Promise<BoqClassifier> {
    const cached = this.models.get(orgId);
    if (cached && Date.now() - cached.builtAt < MODEL_TTL_MS) return cached.clf;
    const samples = await this.prisma.db.boqTrainingSample.findMany({
      where: { orgId },
      select: { text: true, chapterCode: true, subchapterCode: true },
    });
    const clf = BoqClassifier.withSeedCorpus(samples);
    this.models.set(orgId, { clf, builtAt: Date.now() });
    return clf;
  }

  private invalidate(orgId: string): void {
    this.models.delete(orgId);
  }

  reference() {
    return {
      version: REFERENCE_VERSION,
      levels: ["project", "chapter", "subchapter", "work description"],
      chapters: REFERENCE_STRUCTURE.map((c) => ({
        code: c.code,
        name: c.name,
        nameAr: c.nameAr,
        subchapters: c.subchapters.map((s) => ({ code: s.code, name: s.name, nameAr: s.nameAr })),
      })),
      classifier: {
        termWeights: DEFAULT_OPTIONS.termWeights,
        nodeWeights: DEFAULT_OPTIONS.nodeWeights,
        termOrness: Math.round(orness(DEFAULT_OPTIONS.termWeights) * 1000) / 1000,
        nodeOrness: Math.round(orness(DEFAULT_OPTIONS.nodeWeights) * 1000) / 1000,
      },
    };
  }

  /** Classify a free-text work description (handy for testing wording). */
  async classifyText(actor: AuthUser, text: string, headings: string[] = []) {
    return (await this.model(actor.orgId)).classify(text, headings);
  }

  // ---------------------------------------------------------------------------
  // Acquisition module
  // ---------------------------------------------------------------------------

  private async parse(input: UploadInput) {
    const buf = decode(input);
    try {
      const res = await importBoq(input.fileName, buf, sanitizeSchema(input.schema));
      if (res.items.length > MAX_ITEMS) throw new PayloadTooLargeException(`BoQ has more than ${MAX_ITEMS} items`);
      return res;
    } catch (e) {
      if (e instanceof BoqImportError) throw new BadRequestException(e.message);
      throw e;
    }
  }

  /** Read and classify without saving — lets the user check the detected layout first. */
  async preview(actor: AuthUser, projectId: string, input: UploadInput) {
    const project = await this.projects.assertAccess(actor, projectId);
    const res = await this.parse(input);
    const clf = await this.model(project.orgId);
    return {
      format: res.format,
      layout: res.layout,
      warnings: res.warnings,
      itemCount: res.items.length,
      items: res.items.slice(0, PREVIEW_ITEMS).map((it) => {
        const c = clf.classify(it.description, it.path);
        return { ...it, chapterCode: c.chapterCode, subchapterCode: c.subchapterCode, confidence: c.confidence };
      }),
    };
  }

  async import(actor: AuthUser, projectId: string, input: UploadInput) {
    const project = await this.projects.assertAccess(actor, projectId);
    const res = await this.parse(input);
    const clf = await this.model(project.orgId);
    const total = res.items.reduce((s, it) => s + (it.amount ?? 0), 0);

    const doc = await this.prisma.db.boqDocument.create({
      data: {
        orgId: project.orgId,
        projectId,
        name: input.name?.trim() || input.fileName.replace(/\.[^.]+$/, ""),
        fileName: input.fileName,
        format: res.format,
        layout: res.layout as unknown as Prisma.InputJsonValue,
        warnings: res.warnings,
        itemCount: res.items.length,
        totalAmount: Math.round(total * 100) / 100,
        uploadedById: actor.userId,
      },
    });
    const rows = res.items.map((it, i) => this.itemRow(project.orgId, projectId, doc.id, i + 1, it, clf.classify(it.description, it.path)));
    for (let i = 0; i < rows.length; i += 1000) {
      await this.prisma.db.boqItem.createMany({ data: rows.slice(i, i + 1000) });
    }
    return this.documentSummary(actor, doc.id);
  }

  private itemRow(
    orgId: string,
    projectId: string,
    documentId: string,
    seq: number,
    it: RawItem,
    c: Classification,
  ): Prisma.BoqItemCreateManyInput {
    return {
      orgId,
      projectId,
      documentId,
      seq,
      code: it.code ?? null,
      description: it.description,
      searchText: normalizeText(it.description),
      unit: it.unit ?? null,
      quantity: it.quantity ?? null,
      rate: it.rate ?? null,
      amount: it.amount ?? null,
      sourcePath: it.path,
      sourceRef: it.sourceRef,
      ...this.placement(c),
    };
  }

  private placement(c: Classification) {
    return {
      chapterCode: c.chapterCode,
      subchapterCode: c.subchapterCode,
      autoChapterCode: c.chapterCode,
      autoSubchapterCode: c.subchapterCode,
      chapterScore: c.chapterScore,
      subchapterScore: c.subchapterScore,
      reliability: c.reliability,
      confidence: c.confidence,
      candidates: {
        chapters: c.chapterCandidates,
        subchapters: c.subchapterCandidates,
        explanation: c.explanation,
      } as unknown as Prisma.InputJsonValue,
    };
  }

  // ---------------------------------------------------------------------------
  // Edition module
  // ---------------------------------------------------------------------------

  private async loadDocument(actor: AuthUser, id: string) {
    const doc = await this.prisma.db.boqDocument.findUnique({
      where: { id },
      include: { project: { select: { id: true, name: true, nameAr: true, code: true, currency: true } } },
    });
    if (!doc) throw new NotFoundException("BoQ document not found");
    assertTenantAccess(actor, doc.orgId);
    return doc;
  }

  private async loadItem(actor: AuthUser, id: string): Promise<BoqItem> {
    const item = await this.prisma.db.boqItem.findUnique({ where: { id } });
    if (!item) throw new NotFoundException("BoQ item not found");
    assertTenantAccess(actor, item.orgId);
    return item;
  }

  async listDocuments(actor: AuthUser, projectId?: string) {
    if (projectId) await this.projects.assertAccess(actor, projectId);
    return this.prisma.db.boqDocument.findMany({
      where: { ...readScope(actor), ...(projectId ? { projectId } : {}) },
      orderBy: { createdAt: "desc" },
      include: { project: { select: { id: true, name: true, nameAr: true, code: true } } },
    });
  }

  /** Chapters → sub-chapters with counts, totals, colour distribution and accuracy. */
  async documentSummary(actor: AuthUser, id: string) {
    const doc = await this.loadDocument(actor, id);
    const items = await this.prisma.db.boqItem.findMany({
      where: { documentId: id },
      select: {
        chapterCode: true,
        subchapterCode: true,
        autoChapterCode: true,
        autoSubchapterCode: true,
        amount: true,
        confidence: true,
        status: true,
      },
    });

    const chapters = REFERENCE_STRUCTURE.map((c) => ({
      code: c.code,
      name: c.name,
      nameAr: c.nameAr,
      count: 0,
      amount: 0,
      needsReview: 0,
      subchapters: c.subchapters.map((s) => ({ code: s.code, name: s.name, nameAr: s.nameAr, count: 0, amount: 0 })),
    }));
    const byCode = new Map(chapters.map((c) => [c.code, c]));
    const confidence = [0, 0, 0, 0, 0];
    let unclassified = 0;
    let validated = 0;
    let chapterOk = 0;
    let subOk = 0;
    for (const it of items) {
      confidence[it.confidence - 1]!++;
      const ch = it.chapterCode ? byCode.get(it.chapterCode) : undefined;
      if (!ch) {
        unclassified++;
      } else {
        ch.count++;
        ch.amount += it.amount ?? 0;
        if (it.status === BoqItemStatus.AUTO && it.confidence <= 2) ch.needsReview++;
        const sc = ch.subchapters.find((s) => s.code === it.subchapterCode);
        if (sc) {
          sc.count++;
          sc.amount += it.amount ?? 0;
        }
      }
      if (it.status !== BoqItemStatus.AUTO) {
        validated++;
        if (it.autoChapterCode === it.chapterCode) {
          chapterOk++;
          if (it.autoSubchapterCode === it.subchapterCode) subOk++;
        }
      }
    }
    const pct = (n: number) => (validated ? Math.round((1000 * n) / validated) / 10 : null);
    return {
      ...doc,
      chapters: chapters
        .filter((c) => c.count > 0)
        .map((c) => ({
          ...c,
          amount: round2(c.amount),
          subchapters: c.subchapters.filter((s) => s.count > 0).map((s) => ({ ...s, amount: round2(s.amount) })),
        })),
      unclassified,
      confidence,
      // Paper Table 2: accuracy measured on the items users have validated.
      validation: {
        validated,
        total: items.length,
        chapterAccuracy: pct(chapterOk),
        subchapterAccuracy: pct(subOk),
      },
    };
  }

  async items(actor: AuthUser, documentId: string, f: ItemFilter) {
    await this.loadDocument(actor, documentId);
    return this.prisma.db.boqItem.findMany({
      where: {
        documentId,
        ...(f.chapter ? { chapterCode: f.chapter === "none" ? null : f.chapter } : {}),
        ...(f.subchapter ? { subchapterCode: f.subchapter } : {}),
        ...(f.maxConfidence ? { confidence: { lte: f.maxConfidence } } : {}),
        ...(f.status ? { status: f.status } : {}),
      },
      orderBy: { seq: "asc" },
    });
  }

  /** Move an item to another node (or confirm it in place) and learn from it. */
  async placeItem(actor: AuthUser, id: string, chapterCode: string, subchapterCode: string) {
    if (!isValidPlacement(chapterCode, subchapterCode)) {
      throw new BadRequestException(`${subchapterCode} is not a sub-chapter of ${chapterCode}`);
    }
    const item = await this.loadItem(actor, id);
    const corrected = item.autoChapterCode !== chapterCode || item.autoSubchapterCode !== subchapterCode;
    const updated = await this.prisma.db.boqItem.update({
      where: { id },
      data: {
        chapterCode,
        subchapterCode,
        status: corrected ? BoqItemStatus.CORRECTED : BoqItemStatus.CONFIRMED,
        validatedById: actor.userId,
        validatedAt: new Date(),
      },
    });
    // Corrections, and confirmations of placements the model was unsure of,
    // are informative training data. Confident confirmations add nothing.
    if (corrected || item.confidence <= 3) {
      await this.prisma.db.boqTrainingSample.upsert({
        where: { sourceItemId: id },
        create: { orgId: item.orgId, text: item.description, chapterCode, subchapterCode, sourceItemId: id, createdById: actor.userId },
        update: { chapterCode, subchapterCode, createdById: actor.userId },
      });
      this.invalidate(item.orgId);
    }
    return updated;
  }

  async confirmItem(actor: AuthUser, id: string) {
    const item = await this.loadItem(actor, id);
    if (!item.chapterCode || !item.subchapterCode) throw new BadRequestException("Item is unclassified — choose a placement");
    return this.placeItem(actor, id, item.chapterCode, item.subchapterCode);
  }

  /** Accept every still-automatic placement at or above a confidence level. */
  async confirmAll(actor: AuthUser, documentId: string, minConfidence: number) {
    await this.loadDocument(actor, documentId);
    const res = await this.prisma.db.boqItem.updateMany({
      where: { documentId, status: BoqItemStatus.AUTO, confidence: { gte: minConfidence }, chapterCode: { not: null } },
      data: { status: BoqItemStatus.CONFIRMED, validatedById: actor.userId, validatedAt: new Date() },
    });
    return { confirmed: res.count };
  }

  /** Re-run the (now better-trained) classifier on the items nobody validated yet. */
  async reclassify(actor: AuthUser, documentId: string) {
    const doc = await this.loadDocument(actor, documentId);
    const clf = await this.model(doc.orgId);
    const items = await this.prisma.db.boqItem.findMany({ where: { documentId, status: BoqItemStatus.AUTO } });
    let changed = 0;
    for (const it of items) {
      const c = clf.classify(it.description, it.sourcePath);
      if (c.chapterCode !== it.chapterCode || c.subchapterCode !== it.subchapterCode || c.confidence !== it.confidence) changed++;
      await this.prisma.db.boqItem.update({ where: { id: it.id }, data: this.placement(c) });
    }
    return { reclassified: items.length, changed };
  }

  async deleteDocument(actor: AuthUser, id: string) {
    await this.loadDocument(actor, id);
    await this.prisma.db.boqDocument.delete({ where: { id } });
    return { deleted: true };
  }

  // ---------------------------------------------------------------------------
  // Retrieval module
  // ---------------------------------------------------------------------------

  private searchWhere(actor: AuthUser, q: SearchQuery): Prisma.BoqItemWhereInput {
    const words = q.q ? normalizeText(q.q).split(" ").filter((w) => w.length > 0).slice(0, 8) : [];
    const range = (min?: number, max?: number) =>
      min !== undefined || max !== undefined ? { ...(min !== undefined ? { gte: min } : {}), ...(max !== undefined ? { lte: max } : {}) } : undefined;
    const quantity = range(q.minQuantity, q.maxQuantity);
    const rate = range(q.minRate, q.maxRate);
    return {
      ...readScope(actor),
      ...(q.projectId ? { projectId: q.projectId } : {}),
      ...(q.chapter ? { chapterCode: q.chapter } : {}),
      ...(q.subchapter ? { subchapterCode: q.subchapter } : {}),
      ...(q.unit ? { unit: { equals: q.unit, mode: "insensitive" as const } } : {}),
      ...(quantity ? { quantity } : {}),
      ...(rate ? { rate } : {}),
      ...(words.length ? { AND: words.map((w) => ({ searchText: { contains: w } })) } : {}),
    };
  }

  async search(actor: AuthUser, q: SearchQuery) {
    const where = this.searchWhere(actor, q);
    const pageSize = Math.min(Math.max(q.pageSize ?? 50, 1), 200);
    const page = Math.max(q.page ?? 1, 1);
    const [items, agg, byUnit] = await Promise.all([
      this.prisma.db.boqItem.findMany({
        where,
        orderBy: [{ chapterCode: "asc" }, { subchapterCode: "asc" }, { createdAt: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { document: { select: { id: true, name: true, project: { select: { id: true, name: true, nameAr: true, code: true } } } } },
      }),
      this.prisma.db.boqItem.aggregate({
        where,
        _count: { _all: true },
        _avg: { quantity: true, rate: true },
        _sum: { amount: true },
      }),
      // Averaging rates across different units is meaningless — group by unit.
      this.prisma.db.boqItem.groupBy({
        by: ["unit"],
        where,
        _count: { _all: true },
        _avg: { rate: true, quantity: true },
        _min: { rate: true },
        _max: { rate: true },
        _sum: { quantity: true, amount: true },
        orderBy: { _count: { unit: "desc" } },
        take: 12,
      }),
    ]);
    return {
      page,
      pageSize,
      total: agg._count._all,
      stats: {
        count: agg._count._all,
        avgQuantity: round2(agg._avg.quantity ?? 0),
        avgRate: round2(agg._avg.rate ?? 0),
        totalAmount: round2(agg._sum.amount ?? 0),
        byUnit: byUnit.map((u) => ({
          unit: u.unit,
          count: u._count._all,
          avgRate: round2(u._avg.rate ?? 0),
          minRate: u._min.rate,
          maxRate: u._max.rate,
          avgQuantity: round2(u._avg.quantity ?? 0),
          totalQuantity: round2(u._sum.quantity ?? 0),
          totalAmount: round2(u._sum.amount ?? 0),
        })),
      },
      items,
    };
  }

  async export(actor: AuthUser, opts: { documentId?: string; query?: SearchQuery; format: ExportFormat }) {
    let where: Prisma.BoqItemWhereInput;
    let base = "iboq-search";
    if (opts.documentId) {
      const doc = await this.loadDocument(actor, opts.documentId);
      where = { documentId: doc.id };
      base = doc.name;
    } else {
      where = this.searchWhere(actor, opts.query ?? {});
    }
    const items = await this.prisma.db.boqItem.findMany({
      where,
      take: 50_000,
      orderBy: { seq: "asc" },
      include: { document: { select: { name: true, project: { select: { name: true } } } } },
    });
    const file = await exportItems(
      items.map((it) => ({
        project: it.document.project.name,
        document: it.document.name,
        code: it.code,
        description: it.description,
        unit: it.unit,
        quantity: it.quantity,
        rate: it.rate,
        amount: it.amount,
        chapterCode: it.chapterCode,
        subchapterCode: it.subchapterCode,
        confidence: it.confidence,
        status: it.status,
        sourcePath: it.sourcePath,
      })),
      opts.format,
    );
    const safe = base.replace(/[^\p{L}\p{N}._-]+/gu, "_").slice(0, 80) || "iboq";
    return { ...file, fileName: `${safe}.${file.extension}` };
  }
}

function round2(x: number): number {
  return Math.round(x * 100) / 100;
}
