/** Import entry point: detect the file format and extract the raw work items. */

import { readCsv, readXlsx } from "./excel";
import { extractFromGrid } from "./table";
import { readXml } from "./xml";
import type { BoqFormat, Grid, ImportResult, ImportSchema, RawItem, SheetLayout } from "./types";

export * from "./types";
export { parseNumber, codeDepth, isUnitLike } from "./table";

export class BoqImportError extends Error {}

export function detectFormat(fileName: string, buf: Buffer): BoqFormat {
  const ext = fileName.toLowerCase().split(".").pop() ?? "";
  if (buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b) return "EXCEL"; // PK zip → xlsx
  if (buf.length >= 4 && buf[0] === 0xd0 && buf[1] === 0xcf && buf[2] === 0x11 && buf[3] === 0xe0) {
    throw new BoqImportError("Legacy .xls (Excel 97–2003) is not supported — save the file as .xlsx and upload again.");
  }
  const head = buf.subarray(0, 512).toString("utf8").replace(/^\uFEFF/, "").trimStart();
  if (ext === "xml" || head.startsWith("<")) return "XML";
  if (["csv", "tsv", "txt"].includes(ext)) return "CSV";
  if (ext === "xlsx" || ext === "xlsm") return "EXCEL";
  return "CSV";
}

function fromGrids(grids: Grid[], schema: ImportSchema | undefined, warnings: string[]) {
  const wanted = schema?.table?.sheets?.length ? new Set(schema.table.sheets) : undefined;
  const results: Array<{ items: RawItem[]; layout: SheetLayout }> = [];
  for (const g of grids) {
    if (wanted && !wanted.has(g.name)) continue;
    const r = extractFromGrid(g, schema?.table, warnings);
    if (r) results.push(r);
  }
  // Several BoQ sheets (one per trade/bill): the sheet name is the top heading.
  if (results.length > 1) {
    for (const r of results) for (const it of r.items) it.path = [r.layout.sheet, ...it.path];
  }
  return { items: results.flatMap((r) => r.items), layout: { sheets: results.map((r) => r.layout) } };
}

export async function importBoq(fileName: string, buf: Buffer, schema?: ImportSchema): Promise<ImportResult> {
  const format = detectFormat(fileName, buf);
  const warnings: string[] = [];
  let out: Pick<ImportResult, "items" | "layout">;
  try {
    if (format === "EXCEL") out = fromGrids(await readXlsx(buf), schema, warnings);
    else if (format === "CSV") out = fromGrids([readCsv(buf.toString("utf8"), fileName.replace(/\.[^.]+$/, "") || "CSV")], schema, warnings);
    else out = readXml(buf.toString("utf8"), schema?.xml, warnings);
  } catch (e) {
    if (e instanceof BoqImportError) throw e;
    throw new BoqImportError(`Could not read ${format} file: ${(e as Error).message}`);
  }
  if (out.items.length === 0) {
    throw new BoqImportError(
      "No work items were found. Check that the file contains a description column and quantities, or provide a schema (column mapping).",
    );
  }
  return { format, ...out, warnings };
}
