/**
 * Layout-agnostic extraction of work items from tabular BoQs (Excel / CSV).
 *
 * BoQ spreadsheets differ in everything: header wording and language, column
 * order, number of title rows, how chapters are marked, whether amounts are
 * filled in. The extractor therefore works in four steps, each of which an
 * explicit schema can override:
 *
 *   1. find the header row by matching cell text against role synonyms
 *      (English / Arabic / Spanish), or — with no header at all — infer the
 *      columns from their content (longest text = description, short unit
 *      tokens = unit, numeric triple with c ≈ a·b = qty / rate / amount);
 *   2. classify each row as item, heading, summary (totals — skipped) or
 *      continuation text;
 *   3. repair split rows (description on one row, quantities on the next);
 *   4. rebuild the source hierarchy of headings from item/heading codes
 *      (2 → 2.1 → 2.1.3), formatting (bold, indent, CAPITALS, "Bill No.",
 *      "الباب") and row order. That original location is kept on every item.
 */

import { foldDigits, normalizeText } from "../text";
import type { Cell, ColumnRole, Grid, RawItem, RichCell, SheetLayout, TableSchema } from "./types";

// ---------------------------------------------------------------------------
// Cell helpers
// ---------------------------------------------------------------------------

export function cellText(c: Cell | undefined): string {
  if (c === null || c === undefined) return "";
  return String(c).replace(/\s+/g, " ").trim();
}

/**
 * Parse numbers in the formats BoQs use: 1,234.50 · 1.234,50 · 1 234 ·
 * Arabic-Indic digits with ٬/٫ separators · currency prefixes/suffixes.
 */
export function parseNumber(c: Cell | undefined): number | undefined {
  if (c === null || c === undefined) return undefined;
  if (typeof c === "number") return Number.isFinite(c) ? c : undefined;
  let s = foldDigits(String(c)).replace(/٬/g, ",").replace(/٫/g, ".").trim();
  if (s === "" || s === "-" || s === "—") return undefined;
  s = s.replace(/^(iqd|usd|eur|us\$|\$|€|د\.?ع\.?|دينار)\s*/i, "").replace(/\s*(iqd|usd|eur|\$|€|د\.?ع\.?|دينار)$/i, "");
  s = s.replace(/[\s\u00a0']/g, "");
  if (!/^[-+(]?\d[\d.,]*\)?%?$/.test(s)) return undefined;
  const negative = s.startsWith("(") && s.endsWith(")");
  s = s.replace(/[()%+]/g, "");
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma >= 0 && lastDot >= 0) {
    // the separator that appears last is the decimal one
    s = lastComma > lastDot ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else if (lastComma >= 0) {
    const parts = s.split(",");
    // 1,234 / 1,234,567 are thousands; 12,5 is a decimal comma
    s = parts.length > 2 || parts[parts.length - 1]!.length === 3 ? s.replace(/,/g, "") : s.replace(",", ".");
  }
  const n = Number(s);
  if (!Number.isFinite(n)) return undefined;
  return negative ? -n : n;
}

const UNIT_VOCAB = new Set(
  [
    "m", "m1", "m2", "m3", "lm", "rm", "ml", "sqm", "sqft", "cum", "cuft", "km", "mm", "cm",
    "kg", "t", "ton", "tons", "tonne", "tonnes", "no", "nos", "nr", "number", "each", "ea",
    "pcs", "pc", "piece", "set", "sets", "item", "ls", "lumpsum", "sum", "job", "lot", "point",
    "pt", "pts", "ltr", "l", "litre", "liter", "hr", "hour", "day", "days", "month", "week",
    "ud", "u", "pa", "kva", "kw",
    "م", "م1", "م2", "م3", "مط", "متر", "مترمربع", "مترمكعب", "ممربع", "ممكعب", "عدد", "كغم", "كغ", "كيلو",
    "طن", "مقطوعه", "مقطوع", "لتر", "نقطه", "ساعه", "يوم", "شهر", "قطعه", "مجموعه",
  ].map((u) => u),
);

export function normalizeUnit(s: string): string {
  return normalizeText(s).replace(/[\s.\-_/²³]/g, (ch) => (ch === "²" ? "2" : ch === "³" ? "3" : ""));
}

export function isUnitLike(s: string): boolean {
  if (!s || s.length > 14) return false;
  return UNIT_VOCAB.has(normalizeUnit(s));
}

const CODE_RE = /^[a-z]{0,4}[-.\s]?\d{1,4}([.\-/]\d{1,4})*[a-z]?\.?$|^[a-z]([.\-/]\d{1,4})*\.?$|^[ivxlc]{1,6}\.?$/i;

export function isCodeLike(s: string): boolean {
  const t = foldDigits(s).trim();
  return t.length > 0 && t.length <= 20 && CODE_RE.test(t);
}

/** Hierarchy depth implied by an item/heading code: "2" → 1, "2.1" → 2, "B/2/3" → 3. */
export function codeDepth(code: string): number {
  const t = foldDigits(code).trim().replace(/\.$/, "");
  if (!t) return 0;
  return t.split(/[.\-/]/).filter(Boolean).length;
}

// ---------------------------------------------------------------------------
// Header detection
// ---------------------------------------------------------------------------

/** Role synonyms, in priority order (rate/amount before unit/description). */
const ROLE_SYNONYMS: Array<[ColumnRole, string[]]> = [
  ["rate", ["rate", "unit rate", "unit price", "price", "unit cost", "rate per unit", "سعر", "السعر", "سعر الوحده", "سعر المفرد", "الفئه", "سعر الوحده دينار", "precio", "precio unitario", "p unitario"]],
  ["amount", ["amount", "total", "total price", "total amount", "total cost", "cost", "value", "extension", "المبلغ", "مبلغ", "الاجمالي", "المجموع", "الكلفه", "الكلفه الكليه", "القيمه", "السعر الكلي", "المبلغ الكلي", "importe", "total partida"]],
  ["quantity", ["qty", "quantity", "quantities", "quant", "qnty", "الكميه", "كميه", "الكميات", "cantidad", "medicion"]],
  ["description", ["description", "desc", "particulars", "details", "item description", "description of work", "description of works", "work description", "specification", "activity", "work item", "الوصف", "وصف", "البيان", "التفاصيل", "وصف الفقره", "وصف العمل", "تفاصيل العمل", "نوع العمل", "الفقره", "الاعمال", "descripcion", "concepto", "resumen"]],
  ["unit", ["unit", "units", "uom", "u m", "unit of measure", "unit of measurement", "الوحده", "وحده", "وحده القياس", "ud", "unidad"]],
  ["code", ["item", "item no", "no", "nr", "ref", "reference", "code", "s n", "sn", "sr", "sr no", "serial", "pos", "position", "clause", "item code", "رقم", "الرقم", "ت", "تسلسل", "التسلسل", "رقم الفقره", "رمز", "الرمز", "codigo", "partida", "n"]],
];

function headerKey(s: string): string {
  return normalizeText(s.replace(/\([^)]*\)|\[[^\]]*\]/g, " "))
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function matchRole(cell: string): ColumnRole | undefined {
  const key = headerKey(cell);
  if (!key || key.length > 40) return undefined;
  // exact match first, in any role
  for (const [role, syns] of ROLE_SYNONYMS) if (syns.includes(key)) return role;
  // then phrase match; "total price" is an amount even though it says "price"
  const order: ColumnRole[] = ["amount", "rate", "quantity", "description", "unit"]; // codes must match exactly
  for (const role of order) {
    const syns = ROLE_SYNONYMS.find(([r]) => r === role)![1];
    for (const syn of syns) {
      if (syn.length < 3) continue;
      if (key.startsWith(syn + " ") || key.endsWith(" " + syn) || key.includes(" " + syn + " ")) return role;
    }
  }
  return undefined;
}

function rowRoles(row: RichCell[]): Partial<Record<ColumnRole, number>> {
  const roles: Partial<Record<ColumnRole, number>> = {};
  row.forEach((c, i) => {
    const text = cellText(c.value);
    if (!text || typeof c.value === "number") return;
    const r = matchRole(text);
    if (r && roles[r] === undefined) roles[r] = i + 1;
  });
  return roles;
}

function detectHeader(rows: RichCell[][]): { headerRow: number; columns: Partial<Record<ColumnRole, number>> } | undefined {
  let best: { headerRow: number; columns: Partial<Record<ColumnRole, number>>; score: number } | undefined;
  const limit = Math.min(rows.length, 40);
  for (let r = 0; r < limit; r++) {
    const columns = rowRoles(rows[r]!);
    const n = Object.keys(columns).length;
    if (columns.description === undefined || n < 2) continue;
    if (!best || n > best.score) best = { headerRow: r + 1, columns, score: n };
  }
  return best && { headerRow: best.headerRow, columns: best.columns };
}

// ---------------------------------------------------------------------------
// Content-based column inference (no header row)
// ---------------------------------------------------------------------------

function inferColumns(rows: RichCell[][]): Partial<Record<ColumnRole, number>> | undefined {
  const width = Math.max(0, ...rows.map((r) => r.length));
  const sample = rows.filter((r) => r.some((c) => cellText(c.value))).slice(0, 300);
  if (sample.length === 0 || width === 0) return undefined;

  const stats = Array.from({ length: width }, () => ({ filled: 0, text: 0, textLen: 0, num: 0, unit: 0, code: 0 }));
  for (const row of sample) {
    for (let i = 0; i < width; i++) {
      const v = row[i]?.value ?? null;
      const t = cellText(v);
      if (!t) continue;
      const s = stats[i]!;
      s.filled++;
      if (parseNumber(v) !== undefined) s.num++;
      else {
        s.text++;
        s.textLen += t.length;
        if (isUnitLike(t)) s.unit++;
      }
      if (typeof v === "string" && isCodeLike(t)) s.code++;
    }
  }

  const cols: Partial<Record<ColumnRole, number>> = {};
  let bestDesc = -1;
  let bestLen = 0;
  stats.forEach((s, i) => {
    if (s.text === 0) return;
    const avg = s.textLen / s.text;
    if (s.text / s.filled > 0.5 && avg > bestLen && avg > 12) {
      bestLen = avg;
      bestDesc = i;
    }
  });
  if (bestDesc < 0) return undefined;
  cols.description = bestDesc + 1;

  const ratio = (n: number, s: { filled: number }) => (s.filled ? n / s.filled : 0);
  let bestUnit = -1;
  stats.forEach((s, i) => {
    if (i === bestDesc || s.filled < 2) return;
    if (ratio(s.unit, s) > 0.5 && (bestUnit < 0 || s.unit > stats[bestUnit]!.unit)) bestUnit = i;
  });
  if (bestUnit >= 0) cols.unit = bestUnit + 1;

  let bestCode = -1;
  stats.forEach((s, i) => {
    if (i === bestDesc || i === bestUnit || s.filled < 2) return;
    if (ratio(s.code, s) > 0.6 && i < bestDesc && (bestCode < 0 || s.code > stats[bestCode]!.code)) bestCode = i;
  });
  if (bestCode >= 0) cols.code = bestCode + 1;

  const numeric = stats
    .map((s, i) => ({ i, s }))
    .filter(({ i, s }) => i > bestDesc && i !== bestUnit && s.filled >= 2 && ratio(s.num, s) > 0.6)
    .map(({ i }) => i);

  // Find qty · rate ≈ amount among the numeric columns.
  let triple: [number, number, number] | undefined;
  let bestHits = 0;
  for (const a of numeric)
    for (const b of numeric)
      for (const c of numeric) {
        if (!(a < b && b < c)) continue;
        let hits = 0;
        for (const row of sample) {
          const x = parseNumber(row[a]?.value ?? null);
          const y = parseNumber(row[b]?.value ?? null);
          const z = parseNumber(row[c]?.value ?? null);
          if (x !== undefined && y !== undefined && z !== undefined && Math.abs(x * y - z) <= Math.max(0.011, Math.abs(z) * 0.005)) hits++;
        }
        if (hits > bestHits) {
          bestHits = hits;
          triple = [a, b, c];
        }
      }
  if (triple && bestHits >= 2) {
    cols.quantity = triple[0] + 1;
    cols.rate = triple[1] + 1;
    cols.amount = triple[2] + 1;
  } else if (numeric.length >= 1) {
    cols.quantity = numeric[0]! + 1;
    if (numeric[1] !== undefined) cols.rate = numeric[1] + 1;
    if (numeric[2] !== undefined) cols.amount = numeric[2] + 1;
  }
  return cols;
}

// ---------------------------------------------------------------------------
// Row classification and hierarchy
// ---------------------------------------------------------------------------

const SUMMARY_RE =
  /^(sub[- ]?total|total|grand total|carried (forward|to)|brought forward|to collection|collection|page total|summary|المجموع|مجموع|الاجمالي|اجمالي|المنقول|مدور|المدور|الكلفه الكليه|suma|total capitulo)(?=$|[\s:.\-—–])/;

const STRONG_HEADING_RE =
  /^(bill( no)?|section|part|chapter|division|trade|الباب|باب|الفصل|فصل|القسم|قسم|الجزء|جزء|اعمال|capitulo|subcapitulo)(?=$|[\s:.\-—–])/;

/** Text that continues the previous line: lower-case start, punctuation, Arabic "with/including". */
const CONTINUATION_RE = /^([a-z(\-–•,;]|(مع|بما|شامل|شاملا|متضمن|متضمنا)\s)/;

interface ParsedRow {
  kind: "item" | "heading" | "skip";
  rowNo: number;
  code?: string;
  description: string;
  unit?: string;
  quantity?: number;
  rate?: number;
  amount?: number;
  strong: boolean;
  indent: number;
}

function colLetterToNumber(ref: string | number): number {
  if (typeof ref === "number") return ref;
  const t = ref.trim().toUpperCase();
  if (/^\d+$/.test(t)) return Number(t);
  let n = 0;
  for (const ch of t) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n;
}

function isUpperLatin(s: string): boolean {
  const letters = s.replace(/[^A-Za-z]/g, "");
  return letters.length >= 4 && letters === letters.toUpperCase();
}

function parseRow(row: RichCell[], rowNo: number, cols: Partial<Record<ColumnRole, number>>): ParsedRow {
  const get = (role: ColumnRole) => (cols[role] ? row[cols[role]! - 1] : undefined);
  const code = cellText(get("code")?.value ?? null) || undefined;
  let description = cellText(get("description")?.value ?? null);
  const descCell = get("description");
  const unitText = cellText(get("unit")?.value ?? null);
  const unit = unitText && unitText.length <= 14 ? unitText : undefined;
  const quantity = parseNumber(get("quantity")?.value ?? null);
  const rate = parseNumber(get("rate")?.value ?? null);
  const amount = parseNumber(get("amount")?.value ?? null);

  // Headings are often typed in the first column or merged across columns.
  if (!description) {
    const used = new Set(Object.values(cols));
    let longest = "";
    row.forEach((c, i) => {
      if (used.has(i + 1) && i + 1 !== cols.code) return;
      const t = cellText(c.value);
      if (typeof c.value === "string" && t.length > longest.length && !isCodeLike(t)) longest = t;
    });
    if (longest.length > 3) description = longest;
  }

  const anyText = description || code || unit;
  const strong =
    !!(descCell?.bold || row.some((c) => c.bold && cellText(c.value).length > 3)) ||
    isUpperLatin(description) ||
    STRONG_HEADING_RE.test(normalizeText(description));
  const indent = descCell?.indent ?? 0;
  const base = { rowNo, code, description, unit, quantity, rate, amount, strong, indent };

  if (!anyText && quantity === undefined && rate === undefined && amount === undefined) return { ...base, kind: "skip" };
  if (description && SUMMARY_RE.test(normalizeText(description))) return { ...base, kind: "skip" };

  const hasQty = quantity !== undefined;
  const hasMoney = rate !== undefined || amount !== undefined;
  if (hasQty || (unit && hasMoney) || (unit && code && description)) return { ...base, kind: "item" };
  if (description && !unit) return { ...base, kind: "heading" };
  return { ...base, kind: "skip" };
}

/** Rows below the header (or all rows) → items with their original path. */
export function extractFromGrid(
  grid: Grid,
  schema: TableSchema | undefined,
  warnings: string[],
): { items: RawItem[]; layout: SheetLayout } | undefined {
  const rows = grid.rows;
  let headerRow = 0;
  let columns: Partial<Record<ColumnRole, number>> | undefined;
  let detection: SheetLayout["detection"] = "content";

  if (schema?.columns && Object.keys(schema.columns).length > 0) {
    columns = {};
    for (const [role, ref] of Object.entries(schema.columns)) {
      if (ref !== undefined && ref !== "") columns[role as ColumnRole] = colLetterToNumber(ref);
    }
    headerRow = schema.headerRow ?? detectHeader(rows)?.headerRow ?? 0;
    detection = "schema";
  } else {
    const found = schema?.headerRow ? { headerRow: schema.headerRow, columns: rowRoles(rows[schema.headerRow - 1] ?? []) } : detectHeader(rows);
    if (found && found.columns.description !== undefined) {
      headerRow = found.headerRow;
      columns = found.columns;
      detection = "header";
      // A header with only description + one more role: fill numeric roles from content.
      if (columns.quantity === undefined) {
        const inferred = inferColumns(rows.slice(headerRow));
        for (const role of ["quantity", "rate", "amount", "unit"] as ColumnRole[]) {
          const col = inferred?.[role];
          if (columns[role] === undefined && col !== undefined && !Object.values(columns).includes(col)) columns[role] = col;
        }
      }
    } else {
      columns = inferColumns(rows);
      detection = "content";
    }
  }
  if (!columns || columns.description === undefined) return undefined;

  // 1–2. classify rows
  const parsed: ParsedRow[] = [];
  for (let r = headerRow; r < rows.length; r++) {
    const row = rows[r]!;
    // bilingual double header rows directly under the header
    if (r <= headerRow + 1 && Object.keys(rowRoles(row)).length >= 2) continue;
    parsed.push(parseRow(row, r + 1, columns));
  }

  // 3. repair split rows
  for (let i = 0; i < parsed.length; i++) {
    const p = parsed[i]!;
    if (p.kind === "item" && !p.description) {
      const texts: string[] = [];
      for (let j = i - 1; j >= 0; j--) {
        const q = parsed[j]!;
        if (q.kind !== "heading" || q.code || q.strong) break;
        texts.unshift(q.description);
        q.kind = "skip";
        if (!p.code && q.code) p.code = q.code;
      }
      p.description = texts.join(" ");
    }
    // "A  Reinforced concrete … slabs" / "   including formwork  m3 50 200":
    // the coded first line is not a heading but the start of this item.
    if (p.kind === "item" && !p.code && p.description && CONTINUATION_RE.test(p.description) && i > 0) {
      const prev = parsed[i - 1]!;
      if (prev.kind === "heading" && prev.code && !prev.strong) {
        p.description = `${prev.description} ${p.description}`;
        p.code = prev.code;
        prev.kind = "skip";
      }
    }
    if (p.kind === "heading" && !p.code && i > 0) {
      const prev = parsed[i - 1]!;
      if (prev.kind === "item" && CONTINUATION_RE.test(p.description)) {
        prev.description = `${prev.description} ${p.description}`.trim();
        p.kind = "skip";
      }
    }
  }

  // 4. hierarchy
  const items: RawItem[] = [];
  const stack: string[] = [];
  let prevKind: ParsedRow["kind"] | undefined;
  let prevDepth = 0;
  let lastWeakDepth = 0;
  let headings = 0;
  let skipped = 0;
  const anyStrong = parsed.some((p) => p.kind === "heading" && p.strong);

  for (const p of parsed) {
    if (p.kind === "skip") {
      skipped++;
      continue;
    }
    if (p.kind === "heading") {
      headings++;
      let depth: number;
      if (p.code && isCodeLike(p.code)) depth = codeDepth(p.code);
      else if (p.indent > 0) depth = p.indent + 1;
      else if (p.strong) depth = 1;
      else if (prevKind === "heading") depth = prevDepth + 1;
      else depth = lastWeakDepth || (anyStrong ? 2 : 1);
      if (!p.strong && !p.code) lastWeakDepth = depth;
      stack.length = Math.min(stack.length, depth - 1);
      stack.push(p.code && !p.description.startsWith(p.code) ? `${p.code} ${p.description}` : p.description);
      prevDepth = depth;
      prevKind = "heading";
      continue;
    }
    if (!p.description) {
      skipped++;
      continue;
    }
    // Hierarchical item codes (2.1.3) under coded headings: trim the stack.
    if (p.code && codeDepth(p.code) > 1 && stack.length >= codeDepth(p.code)) {
      stack.length = codeDepth(p.code) - 1;
    }
    items.push({
      code: p.code,
      description: p.description,
      unit: p.unit,
      quantity: p.quantity,
      rate: p.rate,
      amount: p.amount ?? (p.quantity !== undefined && p.rate !== undefined ? round2(p.quantity * p.rate) : undefined),
      path: [...stack],
      sourceRef: `${grid.name}!R${p.rowNo}`,
    });
    prevKind = "item";
  }

  if (items.length === 0) return undefined;
  if (columns.quantity === undefined) warnings.push(`${grid.name}: no quantity column found`);
  return {
    items,
    layout: { sheet: grid.name, headerRow, columns, detection, items: items.length, headings, skipped },
  };
}

function round2(x: number): number {
  return Math.round(x * 100) / 100;
}
