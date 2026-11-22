/**
 * Demo seed — RASID_BUILD_SPEC.md §13 ("Karbala Grand Development").
 *
 * Idempotent. M1 populates the tenancy roots and login-able users; project
 * scope (zones, permits, the HW-118 story, etc.) is added as those entities
 * land per milestone, so `pnpm seed:demo` stays reproducible throughout.
 *
 * Demo credentials (dev only):
 *   SUPER_ADMIN  email admin@raqib.iq        password raqib1234
 *   ORG_ADMIN    email owner@karbala.iq      password owner1234
 *   FOREMAN      phone +9647701111111        pin 123456   (أبو علي)
 */
import {
  DocumentCategory,
  DocumentStatus,
  InspectionStatus,
  NcrStatus,
  IncidentType,
  ObservationStatus,
  ObservationType,
  PermitStatus,
  PermitType,
  PrismaClient,
  Role,
  RfiStatus,
  Severity,
  SosStatus,
} from "@prisma/client";
import bcrypt from "bcryptjs";
import { BoqClassifier } from "../src/boq/engine/classifier";
import { importBoq } from "../src/boq/engine/importers";
import * as boqSamples from "../src/boq/engine/samples";
import { normalizeText } from "../src/boq/engine/text";

const prisma = new PrismaClient();
const hash = (s: string) => bcrypt.hash(s, 10);

async function main() {
  const raqib = await prisma.org.upsert({
    where: { id: "org-raqib" },
    update: {},
    create: { id: "org-raqib", name: "Raqib", nameAr: "رقيب" },
  });

  const karbala = await prisma.org.upsert({
    where: { id: "org-karbala" },
    update: {},
    create: {
      id: "org-karbala",
      name: "Karbala Grand Development",
      nameAr: "كربلاء الكبرى للتطوير",
    },
  });

  await prisma.user.upsert({
    where: { phone: "+9647700000001" },
    update: {},
    create: {
      orgId: raqib.id,
      role: Role.SUPER_ADMIN,
      fullName: "Raqib Admin",
      fullNameAr: "مدير رقيب",
      phone: "+9647700000001",
      email: "admin@raqib.iq",
      passwordHash: await hash("raqib1234"),
    },
  });

  await prisma.user.upsert({
    where: { phone: "+9647700000002" },
    update: {},
    create: {
      orgId: karbala.id,
      role: Role.ORG_ADMIN,
      fullName: "Project Owner",
      fullNameAr: "مالك المشروع",
      phone: "+9647700000002",
      email: "owner@karbala.iq",
      passwordHash: await hash("owner1234"),
    },
  });

  const orgAdmin = await prisma.user.findUnique({
    where: { phone: "+9647700000002" },
  });

  const foreman = await prisma.user.upsert({
    where: { phone: "+9647701111111" },
    update: {},
    create: {
      orgId: karbala.id,
      role: Role.FOREMAN,
      fullName: "Abu Ali",
      fullNameAr: "أبو علي",
      phone: "+9647701111111",
      pinHash: await hash("123456"),
    },
  });

  // Demo project "Package 2" with zones 1/2/4/5 (spec §13).
  const project = await prisma.project.upsert({
    where: { id: "proj-p2" },
    update: {},
    create: {
      id: "proj-p2",
      orgId: karbala.id,
      name: "Package 2",
      nameAr: "الحزمة 2",
      code: "KGD-P2",
      location: "Karbala",
      status: "ACTIVE",
      currency: "IQD",
    },
  });

  const zoneDefs = [
    { id: "zone-1", name: "Zone 1", nameAr: "المنطقة 1", sortOrder: 1 },
    { id: "zone-2", name: "Zone 2", nameAr: "المنطقة 2", sortOrder: 2 },
    { id: "zone-4", name: "Zone 4", nameAr: "المنطقة 4", sortOrder: 4 },
    { id: "zone-5", name: "Zone 5", nameAr: "المنطقة 5", sortOrder: 5 },
  ];
  for (const z of zoneDefs) {
    await prisma.zone.upsert({
      where: { id: z.id },
      update: {},
      create: { projectId: project.id, ...z },
    });
  }

  await prisma.crewMember.upsert({
    where: { id: "crew-1" },
    update: {},
    create: {
      id: "crew-1",
      projectId: project.id,
      zoneId: "zone-4",
      fullName: "Hassan Kadhim",
      trade: "rebar",
      badgeNo: "KGD-0142",
    },
  });

  // Open tasks for أبو علي in Zone 4 so the field-app Home has work to show.
  const createdById = orgAdmin?.id ?? foreman.id;
  const taskDefs = [
    {
      id: "task-1",
      title: "Fix rebar spacing in grid C",
      titleAr: "تصحيح تباعد حديد التسليح في المحور C",
    },
    {
      id: "task-2",
      title: "Clear formwork debris, level 3",
      titleAr: "إزالة مخلفات القوالب، الطابق 3",
    },
  ];
  for (const t of taskDefs) {
    await prisma.task.upsert({
      where: { id: t.id },
      update: {},
      create: {
        id: t.id,
        projectId: project.id,
        zoneId: "zone-4",
        title: t.title,
        titleAr: t.titleAr,
        assigneeId: foreman.id,
        createdById,
      },
    });
  }

  await prisma.user.upsert({
    where: { phone: "+9647700000004" },
    update: {},
    create: {
      orgId: karbala.id,
      role: Role.OWNER_VIEWER,
      fullName: "Owner Viewer",
      fullNameAr: "مالك مُطّلع",
      phone: "+9647700000004",
      email: "viewer@karbala.iq",
      passwordHash: await hash("viewer12"),
    },
  });

  const hse = await prisma.user.upsert({
    where: { phone: "+9647700000003" },
    update: {},
    create: {
      orgId: karbala.id,
      role: Role.HSE_OFFICER,
      fullName: "HSE Officer",
      fullNameAr: "مسؤول السلامة",
      phone: "+9647700000003",
      email: "hse@karbala.iq",
      passwordHash: await hash("hse12345"),
    },
  });

  // Dedicated fire-watch user with NO attendance rows — keeps the HW-118
  // violation story intact even though أبو علي has attendance today (M6 KPIs).
  const fireWatch = await prisma.user.upsert({
    where: { phone: "+9647702222222" },
    update: {},
    create: {
      orgId: karbala.id,
      role: Role.FOREMAN,
      fullName: "Karim (fire watch)",
      fullNameAr: "كريم (مراقب الحريق)",
      phone: "+9647702222222",
      pinHash: await hash("222222"),
    },
  });

  // Permit HW-118 — hot work in Zone 4 with a fire watch assigned but NO
  // attendance today, so activation trips the fire-watch rule (spec §13).
  const permit = await prisma.permit.upsert({
    where: { id: "permit-hw-118" },
    update: { fireWatchUserId: fireWatch.id },
    create: {
      id: "permit-hw-118",
      projectId: project.id,
      zoneId: "zone-4",
      number: "HW-118",
      type: PermitType.HOT_WORK,
      description: "Welding of steel brackets, grid C, level 3.",
      requestedById: foreman.id,
      status: PermitStatus.APPROVED,
      fireWatchUserId: fireWatch.id,
      approvedById: hse.id,
    },
  });
  const evExists = await prisma.permitEvent.count({ where: { permitId: permit.id } });
  if (evExists === 0) {
    await prisma.permitEvent.createMany({
      data: [
        { permitId: permit.id, actorId: foreman.id, action: "REQUESTED" },
        { permitId: permit.id, actorId: hse.id, action: "APPROVED" },
      ],
    });
  }

  // SOS heat-exhaustion incident, 1m40s (100s) response (spec §13).
  const raisedAt = new Date("2026-06-18T11:20:00Z");
  await prisma.sosAlert.upsert({
    where: { id: "sos-heat-1" },
    update: {},
    create: {
      id: "sos-heat-1",
      projectId: project.id,
      zoneId: "zone-2",
      raisedById: foreman.id,
      raisedAt,
      respondedById: hse.id,
      respondedAt: new Date(raisedAt.getTime() + 100_000),
      responseSeconds: 100,
      resolvedAt: new Date(raisedAt.getTime() + 600_000),
      status: SosStatus.RESOLVED,
      note: "Heat exhaustion; worker rehydrated and rested.",
    },
  });
  await prisma.incident.upsert({
    where: { id: "inc-heat-1" },
    update: {},
    create: {
      id: "inc-heat-1",
      projectId: project.id,
      zoneId: "zone-2",
      type: IncidentType.FIRST_AID,
      description: "Heat exhaustion, Zone 2 — first aid administered.",
      occurredAt: raisedAt,
      responseSeconds: 100,
      reportedById: hse.id,
    },
  });

  // 41 June observations, 34 closed (spec §13) — incl. a harness observation.
  const obsExisting = await prisma.observation.count({ where: { projectId: project.id } });
  if (obsExisting === 0) {
    const rows = Array.from({ length: 41 }, (_, i) => {
      const n = i + 1;
      return {
        projectId: project.id,
        zoneId: ["zone-1", "zone-2", "zone-4", "zone-5"][i % 4]!,
        number: `OBS-${String(n).padStart(4, "0")}`,
        type:
          n === 1
            ? ObservationType.UNSAFE_ACT
            : (["UNSAFE_CONDITION", "UNSAFE_ACT", "NEAR_MISS"][i % 3] as ObservationType),
        severity: (["LOW", "MEDIUM", "HIGH"][i % 3] as Severity),
        description:
          n === 1 ? "Worker at height without a safety harness." : `Observation ${n}`,
        raisedById: foreman.id,
        status: i < 34 ? ObservationStatus.CLOSED : ObservationStatus.OPEN,
        closedAt: i < 34 ? new Date("2026-06-28T09:00:00Z") : null,
      };
    });
    await prisma.observation.createMany({ data: rows });
  }

  // Earned-value demo numbers (spec §13): workers, June man-hours, verified vs
  // planned per zone. Baseline (0/0) end-May so the June delta equals the
  // snapshot and LEI = verified/planned.
  const zoneData = [
    { id: "zone-1", workers: 186, juneHours: 4310, planned: 90, verified: 92 },
    { id: "zone-2", workers: 298, juneHours: 7860, planned: 80, verified: 81 },
    { id: "zone-4", workers: 412, juneHours: 12040, planned: 63, verified: 58 },
    { id: "zone-5", workers: 351, juneHours: 9215, planned: 33, verified: 34 },
  ];
  const enteredById = orgAdmin?.id ?? foreman.id;
  const now = new Date();
  const todayUtc = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  const shift = project.workingHoursPerShift;

  for (const z of zoneData) {
    await prisma.progressEntry.upsert({
      where: { id: `pe-${z.id}-base` },
      update: {},
      create: {
        id: `pe-${z.id}-base`,
        projectId: project.id,
        zoneId: z.id,
        date: new Date("2026-05-31"),
        plannedPct: 0,
        verifiedPct: 0,
        enteredById,
      },
    });
    await prisma.progressEntry.upsert({
      where: { id: `pe-${z.id}-jun` },
      update: {},
      create: {
        id: `pe-${z.id}-jun`,
        projectId: project.id,
        zoneId: z.id,
        date: new Date("2026-06-30"),
        plannedPct: z.planned,
        verifiedPct: z.verified,
        enteredById,
      },
    });
    // June man-hours (≈ target; headcount × shift).
    await prisma.attendance.upsert({
      where: { id: `att-${z.id}-jun` },
      update: {},
      create: {
        id: `att-${z.id}-jun`,
        projectId: project.id,
        zoneId: z.id,
        date: new Date("2026-06-15"),
        foremanId: foreman.id,
        headcount: Math.round(z.juneHours / shift),
        crewMemberIds: [],
      },
    });
    // Today's headcount → "workers on site" KPI.
    await prisma.attendance.upsert({
      where: { id: `att-${z.id}-today` },
      update: { date: todayUtc, headcount: z.workers },
      create: {
        id: `att-${z.id}-today`,
        projectId: project.id,
        zoneId: z.id,
        date: todayUtc,
        foremanId: foreman.id,
        headcount: z.workers,
        crewMemberIds: [],
      },
    });
  }

  // Document management (spec §13): a folder, 214 documents, 3 overdue RFIs.
  const folder = await prisma.documentFolder.upsert({
    where: { id: "folder-drawings" },
    update: {},
    create: {
      id: "folder-drawings",
      projectId: project.id,
      name: "Drawings",
      nameAr: "المخططات",
      createdById: enteredById,
    },
  });
  const docCount = await prisma.document.count({ where: { projectId: project.id } });
  if (docCount === 0) {
    const cats = Object.values(DocumentCategory);
    const docs = Array.from({ length: 214 }, (_, i) => {
      const n = i + 1;
      return {
        projectId: project.id,
        folderId: folder.id,
        number: `DOC-${String(n).padStart(4, "0")}`,
        title: `Package 2 document ${n}`,
        category: cats[i % cats.length]!,
        status:
          i % 9 === 0
            ? DocumentStatus.IN_REVIEW
            : i % 13 === 0
              ? DocumentStatus.DRAFT
              : DocumentStatus.APPROVED,
        createdById: enteredById,
      };
    });
    await prisma.document.createMany({ data: docs });
  }

  const rfiCount = await prisma.rfi.count({ where: { projectId: project.id } });
  if (rfiCount === 0) {
    const past = (days: number) => new Date(Date.now() - days * 86400000);
    await prisma.rfi.createMany({
      data: [
        { projectId: project.id, number: "RFI-0001", question: "Rebar spec clarification, grid C?", raisedById: hse.id, dueAt: past(5), status: RfiStatus.OPEN },
        { projectId: project.id, number: "RFI-0002", question: "Waterproofing detail at Zone 2 wall?", raisedById: hse.id, dueAt: past(3), status: RfiStatus.OPEN },
        { projectId: project.id, number: "RFI-0003", question: "Confirm concrete mix for slab L3?", raisedById: hse.id, dueAt: past(1), status: RfiStatus.OPEN },
        { projectId: project.id, number: "RFI-0004", question: "MEP routing above ceiling?", raisedById: hse.id, answer: "Follow drawing M-204 rev B.", answeredAt: past(2), status: RfiStatus.ANSWERED },
      ],
    });
  }

  // §13: the harness observation carries an Arabic voice-note record. The
  // audio object is a placeholder key; transcript + playable-record semantics
  // are what the demo shows.
  const harnessObs = await prisma.observation.findFirst({
    where: { projectId: project.id, number: "OBS-0001" },
  });
  if (harnessObs && !harnessObs.voiceNoteId) {
    const audioFile = await prisma.file.upsert({
      where: { id: "file-vn-harness" },
      update: {},
      create: {
        id: "file-vn-harness",
        orgId: karbala.id,
        key: `${karbala.id}/demo/vn-harness.m4a`,
        mime: "audio/m4a",
        sizeBytes: 48213,
        uploadedById: foreman.id,
      },
    });
    const vn = await prisma.voiceNote.upsert({
      where: { id: "vn-harness" },
      update: {},
      create: {
        id: "vn-harness",
        ownerType: "OBSERVATION",
        ownerId: harnessObs.id,
        fileId: audioFile.id,
        durationSec: 14,
        transcript: "عامل يشتغل على السقالة بدون حزام أمان، لازم يوقف الشغل فوراً.",
        transcriptLang: "ar",
        sttStatus: "DONE",
      },
    });
    await prisma.observation.update({
      where: { id: harnessObs.id },
      data: { voiceNoteId: vn.id },
    });
  }

  // Quality (spec §13): 58 inspections — 52 passed, 6 failed with NCRs.
  const inspCount = await prisma.inspection.count({ where: { projectId: project.id } });
  if (inspCount === 0) {
    const zoneIds = ["zone-1", "zone-2", "zone-4", "zone-5"];
    for (let i = 0; i < 58; i++) {
      const failed = i >= 52;
      const insp = await prisma.inspection.create({
        data: {
          projectId: project.id,
          zoneId: zoneIds[i % 4]!,
          number: `INS-${String(i + 1).padStart(4, "0")}`,
          title: `ITP inspection ${i + 1}`,
          itpRef: `ITP-${(i % 9) + 1}`,
          scheduledFor: new Date(Date.UTC(2026, 5, (i % 28) + 1)),
          inspectorId: hse.id,
          status: failed ? InspectionStatus.FAILED : InspectionStatus.PASSED,
          result: {},
        },
      });
      if (failed) {
        await prisma.ncr.create({
          data: {
            projectId: project.id,
            zoneId: insp.zoneId,
            number: `NCR-${String(i - 51).padStart(4, "0")}`,
            inspectionId: insp.id,
            description: `Non-conformance found during ${insp.number}.`,
            severity: Severity.MEDIUM,
            raisedById: hse.id,
            status: NcrStatus.OPEN,
          },
        });
      }
    }
  }

  // ---- i-BoQ: five BoQs in five different layouts, classified ----
  const boqOwner = await prisma.user.findFirstOrThrow({ where: { email: "owner@karbala.iq" } });
  const clf = BoqClassifier.withSeedCorpus();
  const boqFiles: Array<[string, string, () => Promise<Buffer> | Buffer]> = [
    ["boq-demo-a", "Package 2 — main BoQ.xlsx", boqSamples.sampleEnglishXlsx],
    ["boq-demo-b", "مدرسة ابتدائية 18 صف.xlsx", boqSamples.sampleArabicXlsx],
    ["boq-demo-c", "Detached house DH-0215.csv", boqSamples.sampleHeaderlessCsv],
    ["boq-demo-d", "Hospital extension (GAEB).xml", boqSamples.sampleGaebXml],
    ["boq-demo-e", "Villa 12 estimate.xml", boqSamples.sampleFlatXml],
  ];
  for (const [id, fileName, make] of boqFiles) {
    if (await prisma.boqDocument.findUnique({ where: { id } })) continue;
    const res = await importBoq(fileName, await make());
    await prisma.boqDocument.create({
      data: {
        id,
        orgId: karbala.id,
        projectId: project.id,
        name: fileName.replace(/\.[^.]+$/, ""),
        fileName,
        format: res.format,
        layout: res.layout as object,
        warnings: res.warnings,
        itemCount: res.items.length,
        totalAmount: Math.round(res.items.reduce((t, it) => t + (it.amount ?? 0), 0) * 100) / 100,
        uploadedById: boqOwner.id,
      },
    });
    await prisma.boqItem.createMany({
      data: res.items.map((it, i) => {
        const c = clf.classify(it.description, it.path);
        return {
          orgId: karbala.id,
          projectId: project.id,
          documentId: id,
          seq: i + 1,
          code: it.code ?? null,
          description: it.description,
          searchText: normalizeText(it.description),
          unit: it.unit ?? null,
          quantity: it.quantity ?? null,
          rate: it.rate ?? null,
          amount: it.amount ?? null,
          sourcePath: it.path,
          sourceRef: it.sourceRef,
          chapterCode: c.chapterCode,
          subchapterCode: c.subchapterCode,
          autoChapterCode: c.chapterCode,
          autoSubchapterCode: c.subchapterCode,
          chapterScore: c.chapterScore,
          subchapterScore: c.subchapterScore,
          reliability: c.reliability,
          confidence: c.confidence,
          candidates: { chapters: c.chapterCandidates, subchapters: c.subchapterCandidates, explanation: c.explanation } as object,
        };
      }),
    });
  }

  console.log(
    "[seed:demo] ready: Package 2 + earned-value, HW-118, SOS, 41 obs, 58 inspections (6 NCRs), 214 docs, 3 overdue RFIs, 5 i-BoQ documents.",
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
