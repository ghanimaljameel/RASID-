/**
 * Layout-agnostic XML BoQ reader.
 *
 * XML BoQs (GAEB DA XML, cost-database exports, in-house formats) nest work
 * items inside chapter elements under arbitrary tag names. With no schema the
 * reader recognises a work item as any element that has a description-like
 * field plus a quantity/unit/price-like field (as an attribute or as a child
 * element, however deeply its text is wrapped). Enclosing elements that carry a
 * title become the item's original path. A schema (itemTag, groupTag, fields)
 * pins the mapping for formats the heuristics get wrong.
 */

import { XMLParser } from "fast-xml-parser";
import { parseNumber } from "./table";
import type { ColumnRole, RawItem, XmlSchema } from "./types";

type XNode = Record<string, unknown>;

const FIELD_SYNONYMS: Record<ColumnRole, string[]> = {
  code: ["code", "itemno", "itemcode", "no", "number", "ref", "reference", "rno", "rnopart", "pos", "position", "ordinal", "clause", "codigo"],
  description: ["description", "desc", "longtext", "completetext", "detailtxt", "text", "spec", "specification", "outlinetext", "outltxt", "shorttext", "wording", "summary", "resumen", "texto", "concepto", "name", "title", "label", "lbltx"],
  unit: ["unit", "uom", "qu", "unitofmeasure", "measureunit", "units", "unidad", "ud"],
  quantity: ["qty", "quantity", "quant", "qtyfinal", "cantidad", "medicion"],
  rate: ["rate", "up", "unitprice", "price", "unitrate", "unitcost", "precio"],
  amount: ["amount", "total", "it", "totalprice", "totalamount", "value", "importe", "cost"],
};
const GROUP_TITLE = ["title", "name", "label", "lbltx", "heading", "caption", "description", "text", "resumen", "concepto"];

const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** All text inside a value, depth-first, whitespace-collapsed. */
function textOf(v: unknown, depth = 0): string {
  if (v === null || v === undefined || depth > 12) return "";
  if (typeof v === "string" || typeof v === "number") return String(v);
  if (Array.isArray(v)) return v.map((x) => textOf(x, depth + 1)).filter(Boolean).join(" ");
  if (typeof v === "object") {
    return Object.entries(v as XNode)
      .filter(([k]) => !k.startsWith("@_"))
      .map(([, x]) => textOf(x, depth + 1))
      .filter(Boolean)
      .join(" ");
  }
  return "";
}

const clean = (s: string) => s.replace(/\s+/g, " ").trim();

/** Fields directly on an element: attributes and child elements by name. */
function fieldsOf(node: XNode): Map<string, { raw: string; value: unknown }> {
  const m = new Map<string, { raw: string; value: unknown }>();
  for (const [k, v] of Object.entries(node)) {
    if (k === "#text") continue;
    const name = k.startsWith("@_") ? k.slice(2) : k;
    const kk = key(name);
    if (!m.has(kk)) m.set(kk, { raw: name, value: Array.isArray(v) ? v[0] : v });
  }
  return m;
}

/** True when a value is (wrapped) text rather than a container of records. */
function isTextual(v: unknown): boolean {
  if (typeof v === "string" || typeof v === "number") return true;
  if (!v || typeof v !== "object") return false;
  const t = textOf(v);
  return t.length > 0 && t.length < 5000;
}

function pick(
  fields: Map<string, { raw: string; value: unknown }>,
  role: ColumnRole,
  forced?: string,
): { raw: string; text: string } | undefined {
  const names = forced ? [key(forced)] : FIELD_SYNONYMS[role];
  for (const n of names) {
    const f = fields.get(n);
    if (!f) continue;
    if (role === "description" ? !isTextual(f.value) : typeof f.value === "object" && f.value !== null && textOf(f.value).length > 60) continue;
    const text = clean(textOf(f.value));
    if (text) return { raw: f.raw, text };
  }
  return undefined;
}

export function readXml(xml: string, schema: XmlSchema | undefined, warnings: string[]) {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
    removeNSPrefix: true,
    parseTagValue: false,
    parseAttributeValue: false,
    trimValues: true,
    processEntities: true,
    htmlEntities: true,
  });
  let doc: XNode;
  try {
    doc = parser.parse(xml) as XNode;
  } catch (e) {
    throw new Error(`Invalid XML: ${(e as Error).message}`);
  }

  const items: RawItem[] = [];
  const tagCounts = new Map<string, number>();
  const usedFields: Partial<Record<ColumnRole, string>> = {};
  let groupTagSeen: string | undefined;

  const asItem = (tag: string, node: XNode): Omit<RawItem, "path" | "sourceRef"> | undefined => {
    if (schema?.itemTag && key(tag) !== key(schema.itemTag)) return undefined;
    const f = fieldsOf(node);
    let desc = pick(f, "description", schema?.fields?.description);
    // <line qty="3" unit="m">Description as element text</line>
    if (!desc && typeof node["#text"] === "string" && node["#text"].trim()) desc = { raw: "#text", text: clean(node["#text"]) };
    if (!desc) return undefined;
    const q = pick(f, "quantity", schema?.fields?.quantity);
    const u = pick(f, "unit", schema?.fields?.unit);
    const r = pick(f, "rate", schema?.fields?.rate);
    const a = pick(f, "amount", schema?.fields?.amount);
    const quantity = q ? parseNumber(q.text) : undefined;
    const rate = r ? parseNumber(r.text) : undefined;
    const amount = a ? parseNumber(a.text) : undefined;
    if (!schema?.itemTag && quantity === undefined && !u && rate === undefined && amount === undefined) return undefined;
    const c = pick(f, "code", schema?.fields?.code);
    const used: Array<[ColumnRole, { raw: string } | undefined]> = [["description", desc], ["quantity", q], ["unit", u], ["rate", r], ["amount", a], ["code", c]];
    for (const [role, v] of used) if (v && !usedFields[role]) usedFields[role] = v.raw;
    return {
      code: c?.text,
      description: desc.text,
      unit: u?.text && u.text.length <= 14 ? u.text : undefined,
      quantity,
      rate,
      amount: amount ?? (quantity !== undefined && rate !== undefined ? Math.round(quantity * rate * 100) / 100 : undefined),
    };
  };

  const groupTitle = (tag: string, node: XNode): string | undefined => {
    if (schema?.groupTag && key(tag) !== key(schema.groupTag)) return undefined;
    const f = fieldsOf(node);
    for (const n of schema?.groupTitle ? [key(schema.groupTitle)] : GROUP_TITLE) {
      const v = f.get(n);
      if (v && isTextual(v.value)) {
        const t = clean(textOf(v.value));
        if (t && t.length <= 300) return t;
      }
    }
    return undefined;
  };

  const walk = (tag: string, value: unknown, path: string[], where: string, depth: number) => {
    if (depth > 60 || value === null || typeof value !== "object") return;
    if (Array.isArray(value)) {
      value.forEach((v, i) => walk(tag, v, path, `${where}[${i + 1}]`, depth + 1));
      return;
    }
    const node = value as XNode;
    const item = asItem(tag, node);
    if (item) {
      tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
      items.push({ ...item, path: [...path], sourceRef: where });
      return;
    }
    const before = items.length;
    const title = groupTitle(tag, node);
    const childPath = title ? [...path, title] : path;
    for (const [k, v] of Object.entries(node)) {
      if (k.startsWith("@_") || k === "#text") continue;
      walk(k, v, childPath, `${where}/${k}`, depth + 1);
    }
    if (title && items.length > before && !groupTagSeen) groupTagSeen = tag;
  };

  for (const [k, v] of Object.entries(doc)) {
    if (k.startsWith("?")) continue;
    walk(k, v, [], `/${k}`, 0);
  }

  // Titles of the document root (project name, etc.) are not chapters.
  const commonPrefix = longestCommonPrefix(items.map((i) => i.path));
  if (commonPrefix > 0 && items.length > 1) for (const it of items) it.path = it.path.slice(commonPrefix);

  const itemTag = [...tagCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? schema?.itemTag ?? "";
  if (items.length === 0) warnings.push("No work items recognised in the XML; provide an XML schema (itemTag / fields).");
  return {
    items,
    layout: {
      xml: {
        itemTag,
        groupTag: schema?.groupTag ?? groupTagSeen,
        fields: usedFields,
        detection: (schema?.itemTag || schema?.fields ? "schema" : "auto") as "schema" | "auto",
      },
    },
  };
}

function longestCommonPrefix(paths: string[][]): number {
  if (paths.length === 0) return 0;
  let n = 0;
  for (;;) {
    const v = paths[0]![n];
    if (v === undefined) return n;
    if (paths.some((p) => p[n] !== v)) return n;
    // keep at least one level when every item would lose its whole path
    if (paths.every((p) => p.length === n + 1)) return n;
    n++;
  }
}
