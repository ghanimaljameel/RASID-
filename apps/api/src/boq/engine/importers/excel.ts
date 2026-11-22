/** Excel (.xlsx) and CSV/TSV readers → grids for the table extractor. */

import ExcelJS from "exceljs";
import type { Cell, Grid, RichCell } from "./types";

function primitive(v: ExcelJS.CellValue): Cell {
  if (v === null || v === undefined) return null;
  if (typeof v === "number" || typeof v === "string") return v;
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object") {
    if ("result" in v) {
      const r = (v as ExcelJS.CellFormulaValue).result;
      if (r === undefined || r === null) return null;
      if (typeof r === "object" && "error" in r) return null;
      return primitive(r as ExcelJS.CellValue);
    }
    if ("richText" in v) return (v as ExcelJS.CellRichTextValue).richText.map((t) => t.text).join("");
    if ("text" in v) return String((v as ExcelJS.CellHyperlinkValue).text);
    if ("error" in v) return null;
  }
  return String(v);
}

export async function readXlsx(buffer: Buffer): Promise<Grid[]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as unknown as ArrayBuffer);
  const grids: Grid[] = [];
  wb.eachSheet((ws) => {
    if (ws.state && ws.state !== "visible") return; // hidden working sheets
    const rows: RichCell[][] = [];
    const width = ws.columnCount;
    for (let r = 1; r <= ws.rowCount; r++) {
      const row = ws.getRow(r);
      const cells: RichCell[] = [];
      for (let c = 1; c <= width; c++) {
        const cell = row.getCell(c);
        // A merged range repeats its master value; keep it on the master only.
        const isSlave = cell.isMerged && cell.master && cell.master.address !== cell.address;
        cells.push({
          value: isSlave ? null : primitive(cell.value),
          bold: cell.font?.bold || undefined,
          indent: cell.alignment?.indent || undefined,
        });
      }
      rows.push(cells);
    }
    grids.push({ name: ws.name, rows });
  });
  return grids;
}

/** Minimal RFC-4180 CSV parser with delimiter sniffing (, ; tab). */
export function readCsv(text: string, name = "CSV"): Grid {
  const src = text.replace(/^\uFEFF/, "");
  const firstLines = src.split(/\r?\n/).slice(0, 10).join("\n");
  const counts = [",", ";", "\t"].map((d) => ({ d, n: firstLines.split(d).length }));
  const delim = counts.sort((a, b) => b.n - a.n)[0]!.d;

  const rows: RichCell[][] = [];
  let row: RichCell[] = [];
  let field = "";
  let quoted = false;
  const pushField = () => {
    const t = field.trim();
    row.push({ value: t === "" ? null : t });
    field = "";
  };
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += ch;
      continue;
    }
    if (ch === '"' && field.trim() === "") quoted = true;
    else if (ch === delim) pushField();
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      pushField();
      rows.push(row);
      row = [];
    } else field += ch;
  }
  if (field !== "" || row.length > 0) {
    pushField();
    rows.push(row);
  }
  return { name, rows };
}
