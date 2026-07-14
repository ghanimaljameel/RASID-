import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import type { ReportModel } from "./report.model";

const NAVY = "1A3A6B";
const GOLD = "C8961E";
const GREY = "6B7280";

function heading(text: string): Paragraph {
  return new Paragraph({
    spacing: { before: 280, after: 120 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: GOLD, space: 2 } },
    children: [new TextRun({ text, bold: true, color: NAVY, size: 26 })],
  });
}

function para(text: string, opts: { color?: string; bold?: boolean; size?: number } = {}): Paragraph {
  return new Paragraph({
    spacing: { after: 80 },
    children: [
      new TextRun({ text, color: opts.color ?? "222222", bold: opts.bold, size: opts.size ?? 20 }),
    ],
  });
}

function bullets(items: string[]): Paragraph[] {
  return items.map(
    (t) =>
      new Paragraph({
        bullet: { level: 0 },
        spacing: { after: 60 },
        children: [new TextRun({ text: t, size: 20 })],
      }),
  );
}

function cell(text: string, opts: { header?: boolean; align?: (typeof AlignmentType)[keyof typeof AlignmentType] } = {}): TableCell {
  return new TableCell({
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    shading: opts.header ? { fill: NAVY } : undefined,
    children: [
      new Paragraph({
        alignment: opts.align,
        children: [
          new TextRun({
            text,
            bold: opts.header,
            color: opts.header ? "FFFFFF" : "222222",
            size: 18,
          }),
        ],
      }),
    ],
  });
}

function table(headers: string[], rows: string[][]): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 2, color: "D8DEE9" },
      bottom: { style: BorderStyle.SINGLE, size: 2, color: "D8DEE9" },
      left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 1, color: "E5E9F0" },
      insideVertical: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    },
    rows: [
      new TableRow({ tableHeader: true, children: headers.map((h) => cell(h, { header: true })) }),
      ...rows.map((r) => new TableRow({ children: r.map((c, i) => cell(c, { align: i === 0 ? AlignmentType.LEFT : AlignmentType.CENTER })) })),
    ],
  });
}

function fmtDur(s: number | null): string {
  if (s == null) return "—";
  const m = Math.floor(s / 60);
  return m > 0 ? `${m}m ${s % 60}s` : `${s}s`;
}
const n = (v: number) => v.toLocaleString("en");

/** Build the monthly report .docx (spec §8.5). Returns the file bytes. */
export function buildDocx(m: ReportModel): Promise<Buffer> {
  const children: (Paragraph | Table)[] = [];

  // Cover
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 60 },
      children: [new TextRun({ text: "RASID · راصد", bold: true, color: NAVY, size: 40 })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: "Monthly Project Report", color: GOLD, bold: true, size: 24 })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 240 },
      children: [
        new TextRun({ text: `${m.project.name} (${m.project.code}) — ${m.period}`, color: GREY, size: 22 }),
      ],
    }),
  );

  // Executive Summary
  children.push(heading("Executive Summary"));
  children.push(
    para(
      `During ${m.period}, ${m.project.name} recorded ${n(m.glance.workersOnSite)} workers on site with ` +
        `${n(m.glance.totalManHours)} man-hours. Verified progress reached ${m.glance.verifiedPct}% against a plan of ` +
        `${m.glance.plannedPct}%. There were ${m.glance.openSafetyItems} open safety item(s); average SOS response was ` +
        `${fmtDur(m.glance.avgResponseSeconds)}. The document register holds ${n(m.glance.documents)} documents with ` +
        `${m.glance.openRfis} open RFI(s).`,
    ),
  );

  // Month at a Glance
  children.push(heading("Month at a Glance"));
  children.push(
    table(
      ["Metric", "Value"],
      [
        ["Workers on site", n(m.glance.workersOnSite)],
        ["Man-hours", n(m.glance.totalManHours)],
        ["Verified progress", `${m.glance.verifiedPct}%`],
        ["Planned progress", `${m.glance.plannedPct}%`],
        ["Open safety items", String(m.glance.openSafetyItems)],
        ["Avg SOS response", fmtDur(m.glance.avgResponseSeconds)],
        ["Documents", n(m.glance.documents)],
        ["Open RFIs", String(m.glance.openRfis)],
      ],
    ),
  );

  // Workforce
  children.push(heading("Workforce"));
  children.push(
    table(
      ["Zone", "Headcount (period)", "Man-hours"],
      m.workforce.byZone.map((z) => [z.name, n(Math.round(z.headcount)), n(z.manHours)]),
    ),
  );

  // Verified Progress by Zone
  children.push(heading("Verified Progress by Zone"));
  children.push(
    table(
      ["Zone", "Verified %", "Planned %"],
      m.progress.map((z) => [z.name, `${z.verifiedPct}%`, `${z.plannedPct}%`]),
    ),
  );

  // Labour vs Output (Earned Value)
  children.push(heading("Labour vs Output (Earned Value)"));
  children.push(
    table(
      ["Zone", "Man-hours", "Verified %", "Planned %", "LEI"],
      m.earnedValue.zones.map((z) => [
        z.name,
        n(z.hours),
        `${z.verifiedPct}%`,
        `${z.plannedPct}%`,
        z.lei == null ? "—" : z.lei.toFixed(2),
      ]),
    ),
  );
  for (const z of m.earnedValue.zones) {
    children.push(para(z.insight.text, { color: z.insight.level === "danger" ? "B3261E" : z.insight.level === "warn" ? "B26A00" : "2E7D32" }));
  }

  // HSE
  children.push(heading("HSE Performance"));
  children.push(
    table(
      ["Metric", "Value"],
      [
        ["Observations (total)", String(m.hse.observations.total)],
        ["Observations closed", String(m.hse.observations.closed)],
        ["Observations open", String(m.hse.observations.open)],
        ["Incidents", String(m.hse.incidents)],
        ["SOS alerts", String(m.hse.sos.count)],
        ["Avg SOS response", fmtDur(m.hse.sos.avgResponseSeconds)],
      ],
    ),
  );
  if (m.hse.notableEvents.length) {
    children.push(para("Notable events", { bold: true, color: NAVY }));
    children.push(...bullets(m.hse.notableEvents));
  }
  if (m.hse.openHighItems.length) {
    children.push(para("Open high-priority items", { bold: true, color: NAVY }));
    children.push(...bullets(m.hse.openHighItems));
  }

  // Quality & Documents
  children.push(heading("Quality & Documents"));
  children.push(
    table(
      ["Metric", "Value"],
      [
        ["Documents (total)", n(m.quality.documentsTotal)],
        ["Approved", String(m.quality.documentsApproved)],
        ["In review", String(m.quality.documentsInReview)],
        ["RFIs open", String(m.quality.rfis.open)],
        ["RFIs overdue", String(m.quality.rfis.overdue)],
        ["RFIs answered", String(m.quality.rfis.answered)],
      ],
    ),
  );

  // Recommendations & Look-Ahead
  children.push(heading("Recommendations"));
  children.push(...bullets(m.recommendations));
  children.push(heading("Look-Ahead"));
  children.push(...bullets(m.lookAhead));

  children.push(
    new Paragraph({
      spacing: { before: 240 },
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({ text: `Generated by RASID · ${new Date(m.generatedAt).toISOString().slice(0, 10)}`, color: GREY, italics: true, size: 16 }),
      ],
    }),
  );

  const doc = new Document({
    creator: "RASID",
    title: `RASID Monthly Report — ${m.project.name} ${m.period}`,
    sections: [{ properties: {}, children }],
  });
  return Packer.toBuffer(doc);
}
