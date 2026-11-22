/**
 * Export of integrated BoQ data (paper §4.2.3): the classified items laid out
 * in the reference structure, as CSV, XLSX or XML — for spreadsheets, other
 * estimating tools or OLAP/ETL loading.
 */

import ExcelJS from "exceljs";
import { REFERENCE_STRUCTURE, type ReferenceChapter } from "./reference";

export interface ExportItem {
  project: string;
  document: string;
  code?: string | null;
  description: string;
  unit?: string | null;
  quantity?: number | null;
  rate?: number | null;
  amount?: number | null;
  chapterCode?: string | null;
  subchapterCode?: string | null;
  confidence: number;
  status: string;
  sourcePath: string[];
}

export type ExportFormat = "csv" | "xlsx" | "xml";

function names(ref: ReferenceChapter[]) {
  const m = new Map<string, { name: string; nameAr: string }>();
  for (const c of ref) {
    m.set(c.code, c);
    for (const s of c.subchapters) m.set(s.code, s);
  }
  return m;
}

function sortItems(items: ExportItem[]): ExportItem[] {
  return [...items].sort(
    (a, b) =>
      (a.chapterCode ?? "ZZZ").localeCompare(b.chapterCode ?? "ZZZ") ||
      (a.subchapterCode ?? "ZZZ").localeCompare(b.subchapterCode ?? "ZZZ"),
  );
}

const HEADER = [
  "Project", "Document", "Chapter", "Chapter name", "Sub-chapter", "Sub-chapter name",
  "Code", "Description", "Unit", "Quantity", "Rate", "Amount", "Confidence", "Status", "Original location",
];

function rows(items: ExportItem[], ref: ReferenceChapter[]): Array<Array<string | number | null>> {
  const n = names(ref);
  return sortItems(items).map((it) => [
    it.project,
    it.document,
    it.chapterCode ?? "",
    it.chapterCode ? n.get(it.chapterCode)?.name ?? "" : "",
    it.subchapterCode ?? "",
    it.subchapterCode ? n.get(it.subchapterCode)?.name ?? "" : "",
    it.code ?? "",
    it.description,
    it.unit ?? "",
    it.quantity ?? null,
    it.rate ?? null,
    it.amount ?? null,
    it.confidence,
    it.status,
    it.sourcePath.join(" > "),
  ]);
}

function csvCell(v: string | number | null): string {
  if (v === null) return "";
  const s = String(v);
  // Neutralise spreadsheet formula injection from BoQ text.
  const safe = /^[=+\-@\t\r]/.test(s) && typeof v === "string" ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

function xmlEsc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export async function exportItems(
  items: ExportItem[],
  format: ExportFormat,
  ref: ReferenceChapter[] = REFERENCE_STRUCTURE,
): Promise<{ body: Buffer; contentType: string; extension: string }> {
  if (format === "csv") {
    const lines = [HEADER, ...rows(items, ref)].map((r) => r.map(csvCell).join(","));
    return { body: Buffer.from("\uFEFF" + lines.join("\r\n"), "utf8"), contentType: "text/csv; charset=utf-8", extension: "csv" };
  }
  if (format === "xlsx") {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("i-BoQ");
    ws.addRow(HEADER).font = { bold: true };
    for (const r of rows(items, ref)) ws.addRow(r);
    ws.getColumn(8).width = 70;
    ws.autoFilter = { from: "A1", to: `O${ws.rowCount}` };
    return {
      body: Buffer.from(await wb.xlsx.writeBuffer()),
      contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      extension: "xlsx",
    };
  }
  // XML grouped by the reference structure.
  const n = names(ref);
  const byChapter = new Map<string, Map<string, ExportItem[]>>();
  for (const it of sortItems(items)) {
    const c = it.chapterCode ?? "UNCLASSIFIED";
    const s = it.subchapterCode ?? "UNCLASSIFIED";
    if (!byChapter.has(c)) byChapter.set(c, new Map());
    const subs = byChapter.get(c)!;
    if (!subs.has(s)) subs.set(s, []);
    subs.get(s)!.push(it);
  }
  const out: string[] = ['<?xml version="1.0" encoding="UTF-8"?>', '<iboq reference="' + xmlEsc(ref === REFERENCE_STRUCTURE ? "iboq-ref-1" : "custom") + '">'];
  for (const [c, subs] of byChapter) {
    out.push(`  <chapter code="${xmlEsc(c)}" name="${xmlEsc(n.get(c)?.name ?? "")}">`);
    for (const [s, list] of subs) {
      out.push(`    <subchapter code="${xmlEsc(s)}" name="${xmlEsc(n.get(s)?.name ?? "")}">`);
      for (const it of list) {
        const attrs = [
          `project="${xmlEsc(it.project)}"`,
          it.code ? `code="${xmlEsc(it.code)}"` : "",
          it.unit ? `unit="${xmlEsc(it.unit)}"` : "",
          it.quantity != null ? `quantity="${it.quantity}"` : "",
          it.rate != null ? `rate="${it.rate}"` : "",
          it.amount != null ? `amount="${it.amount}"` : "",
          `confidence="${it.confidence}"`,
          `status="${it.status}"`,
        ].filter(Boolean);
        out.push(`      <item ${attrs.join(" ")}>`);
        out.push(`        <description>${xmlEsc(it.description)}</description>`);
        if (it.sourcePath.length) out.push(`        <source>${xmlEsc(it.sourcePath.join(" > "))}</source>`);
        out.push("      </item>");
      }
      out.push("    </subchapter>");
    }
    out.push("  </chapter>");
  }
  out.push("</iboq>");
  return { body: Buffer.from(out.join("\n"), "utf8"), contentType: "application/xml; charset=utf-8", extension: "xml" };
}
