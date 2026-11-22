/** Shared types of the i-BoQ import process (paper §4.2.1 "The import process"). */

export type BoqFormat = "EXCEL" | "CSV" | "XML";

export type ColumnRole = "code" | "description" | "unit" | "quantity" | "rate" | "amount";

/** A work description extracted from a BoQ, before classification. */
export interface RawItem {
  code?: string;
  description: string;
  unit?: string;
  quantity?: number;
  rate?: number;
  amount?: number;
  /** Titles of the item's ancestors in the source BoQ (its original location). */
  path: string[];
  /** Where it came from: "Sheet1!R12" or an XML element path. */
  sourceRef: string;
}

/**
 * A "schema" in the paper's sense — a format description that tells the
 * importer how a given file is organised. Every field is optional: whatever
 * is not given is detected automatically.
 */
export interface TableSchema {
  /** Sheet names to read (default: every sheet that contains items). */
  sheets?: string[];
  /** 1-based header row. 0 = the file has no header row. */
  headerRow?: number;
  /** Role → column letter ("C") or 1-based column number. */
  columns?: Partial<Record<ColumnRole, string | number>>;
}

export interface XmlSchema {
  /** Element name that holds one work item (e.g. "Item"). */
  itemTag?: string;
  /** Element name of grouping nodes (chapters), e.g. "BoQCtgy". */
  groupTag?: string;
  /** Role → child element or attribute name inside an item. */
  fields?: Partial<Record<ColumnRole, string>>;
  /** Child element / attribute holding a group's title. */
  groupTitle?: string;
}

export interface ImportSchema {
  table?: TableSchema;
  xml?: XmlSchema;
}

export interface SheetLayout {
  sheet: string;
  headerRow: number; // 1-based, 0 = none
  columns: Partial<Record<ColumnRole, number>>; // 1-based
  /** How the column map was obtained. */
  detection: "schema" | "header" | "content";
  items: number;
  headings: number;
  skipped: number;
}

export interface ImportResult {
  format: BoqFormat;
  items: RawItem[];
  /** Per sheet (tables) or a single entry describing the XML mapping. */
  layout: {
    sheets?: SheetLayout[];
    xml?: { itemTag: string; groupTag?: string; fields: Partial<Record<ColumnRole, string>>; detection: "schema" | "auto" };
  };
  warnings: string[];
}

export type Cell = string | number | null;

/** A cell plus the formatting hints that help to tell headings from items. */
export interface RichCell {
  value: Cell;
  bold?: boolean;
  indent?: number;
}

export interface Grid {
  name: string;
  rows: RichCell[][];
}
