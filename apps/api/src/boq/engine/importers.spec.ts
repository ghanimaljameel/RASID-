import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { BoqImportError, codeDepth, detectFormat, importBoq, isUnitLike, parseNumber } from "./importers";
import { exportItems } from "./export";
import {
  sampleArabicXlsx,
  sampleEnglishXlsx,
  sampleFlatXml,
  sampleGaebXml,
  sampleHeaderlessCsv,
} from "./samples";

describe("cell parsing helpers", () => {
  it("parses the number formats BoQs use", () => {
    expect(parseNumber("1,234.50")).toBe(1234.5);
    expect(parseNumber("1.234,50")).toBe(1234.5);
    expect(parseNumber("12,5")).toBe(12.5);
    expect(parseNumber("1,234")).toBe(1234);
    expect(parseNumber("٣٢٫٥")).toBe(32.5);
    expect(parseNumber("١٬٢٥٠")).toBe(1250);
    expect(parseNumber("IQD 15,000")).toBe(15000);
    expect(parseNumber("(200)")).toBe(-200);
    expect(parseNumber("LS")).toBeUndefined();
    expect(parseNumber("")).toBeUndefined();
    expect(parseNumber("2.1.3")).toBeUndefined();
  });

  it("recognises units and code depths", () => {
    for (const u of ["m2", "m²", "M3", "No.", "nr", "L.S.", "م3", "م.ط", "عدد", "طن", "مقطوعة"]) expect(isUnitLike(u)).toBe(true);
    expect(isUnitLike("Excavation")).toBe(false);
    expect(codeDepth("2")).toBe(1);
    expect(codeDepth("2.1.3")).toBe(3);
    expect(codeDepth("B/2/3")).toBe(3);
  });

  it("detects file formats by content, not just extension", () => {
    expect(detectFormat("boq.bin", Buffer.from("PK\x03\x04rest"))).toBe("EXCEL");
    expect(detectFormat("boq.txt", Buffer.from("  <?xml version='1.0'?><a/>"))).toBe("XML");
    expect(detectFormat("boq.csv", Buffer.from("a;b;c"))).toBe("CSV");
    expect(() => detectFormat("old.xls", Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0, 0]))).toThrow(BoqImportError);
  });
});

describe("importing heterogeneous BoQs", () => {
  it("English workbook: header below title rows, two bills, bold headings, sub-totals skipped", async () => {
    const r = await importBoq("project-a.xlsx", await sampleEnglishXlsx());
    expect(r.format).toBe("EXCEL");
    expect(r.layout.sheets).toHaveLength(2);
    expect(r.layout.sheets![0]).toMatchObject({ headerRow: 4, detection: "header", columns: { code: 1, description: 2, unit: 3, quantity: 4, rate: 5, amount: 6 } });
    expect(r.items).toHaveLength(17);
    expect(r.items.some((i) => /sub-total/i.test(i.description))).toBe(false);
    const footing = r.items.find((i) => i.code === "2.2")!;
    expect(footing).toMatchObject({ unit: "m3", quantity: 156, rate: 185000, amount: 28_860_000 });
    expect(footing.path).toEqual(["Bill 1 - Substructure", "BILL No. 2 — CONCRETE WORK"]);
    expect(footing.sourceRef).toBe("Bill 1 - Substructure!R13");
  });

  it("Arabic workbook: Arabic headers, Arabic-Indic numbers, nested sections without codes", async () => {
    const r = await importBoq("project-b.xlsx", await sampleArabicXlsx());
    expect(r.items).toHaveLength(14);
    expect(r.layout.sheets![0]!.columns).toMatchObject({ description: 2, unit: 3, quantity: 4, rate: 5, amount: 6 });
    const rebar = r.items.find((i) => i.description.includes("حديد التسليح"))!;
    expect(rebar).toMatchObject({ unit: "طن", quantity: 32.5, rate: 1_200_000, amount: 39_000_000 });
    expect(rebar.path).toEqual(["الباب الثاني: الأعمال الخرسانية", "الهيكل"]);
    expect(r.items.find((i) => i.description.startsWith("حفر"))!.path).toEqual(["الباب الأول: أعمال الحفر والدفن"]);
    expect(r.items.some((i) => i.description.includes("المجموع"))).toBe(false);
  });

  it("headerless CSV: columns inferred from content, hierarchy from codes, decimal commas", async () => {
    const r = await importBoq("project-c.csv", sampleHeaderlessCsv());
    expect(r.format).toBe("CSV");
    expect(r.layout.sheets![0]).toMatchObject({ headerRow: 0, detection: "content", columns: { code: 1, description: 2, unit: 3, quantity: 4, rate: 5 } });
    expect(r.items).toHaveLength(7);
    const scrub = r.items[0]!;
    expect(scrub).toMatchObject({ code: "1.1.1", quantity: 850, rate: 1.2, amount: 1020 });
    expect(scrub.path).toEqual(["1 Land preparation", "1.1 Preliminary actions"]);
    expect(r.items.find((i) => i.code === "2.1")!.path).toEqual(["2 Sanitation"]);
    expect(r.items.find((i) => i.code === "1.1.2")!.quantity).toBe(1240.5);
  });

  it("GAEB-like XML: nested categories, deeply wrapped description text", async () => {
    const r = await importBoq("project-d.xml", sampleGaebXml());
    expect(r.format).toBe("XML");
    expect(r.layout.xml).toMatchObject({ itemTag: "Item", groupTag: "BoQCtgy", detection: "auto" });
    expect(r.items).toHaveLength(6);
    expect(r.items[0]).toMatchObject({ code: "010", unit: "m2", quantity: 540, rate: 28.5, path: ["Roof works"] });
    expect(r.items[0]!.description).toContain("Bituminous waterproofing membrane");
    expect(r.items[5]!.path).toEqual(["Mechanical installations"]);
  });

  it("flat XML with attributes and element text", async () => {
    const r = await importBoq("project-e.xml", sampleFlatXml());
    expect(r.items).toHaveLength(4);
    expect(r.items[0]).toMatchObject({ code: "E1", unit: "m2", quantity: 300, rate: 18, amount: 5400, path: ["External works"] });
  });

  it("an explicit schema overrides detection (paper's 'schemata')", async () => {
    const csv = Buffer.from(["A;Qty;Unit;Text", "x;10;m2;Cement sand plaster to walls", "y;5;m3;Excavation for trenches"].join("\n"));
    const auto = await importBoq("odd.csv", csv);
    expect(auto.items[0]!.description).toBe("Cement sand plaster to walls");
    const r = await importBoq("odd.csv", csv, { table: { headerRow: 1, columns: { code: "A", quantity: 2, unit: "C", description: "D" } } });
    expect(r.layout.sheets![0]!.detection).toBe("schema");
    expect(r.items[1]).toMatchObject({ code: "y", quantity: 5, unit: "m3", description: "Excavation for trenches" });

    const xml = Buffer.from(`<r><w><t>Paint walls</t><n>12</n></w><w><t>Plaster walls</t><n>3</n></w></r>`);
    const x = await importBoq("odd.xml", xml, { xml: { itemTag: "w", fields: { description: "t", quantity: "n" } } });
    expect(x.items.map((i) => i.quantity)).toEqual([12, 3]);
  });

  it("joins descriptions split over several rows", async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("BoQ");
    ws.addRow(["Item", "Description", "Unit", "Qty", "Rate"]);
    ws.addRow(["A", "Reinforced concrete grade C30 in suspended slabs"]);
    ws.addRow(["", "including formwork and curing", "m3", 50, 200]);
    ws.addRow(["B", "Clay brick wall 240 mm", "m2", 100, 30]);
    ws.addRow(["", "in cement mortar 1:3"]);
    const r = await importBoq("split.xlsx", Buffer.from(await wb.xlsx.writeBuffer()));
    expect(r.items).toHaveLength(2);
    expect(r.items[0]).toMatchObject({ code: "A", quantity: 50, description: "Reinforced concrete grade C30 in suspended slabs including formwork and curing" });
    expect(r.items[1]!.description).toBe("Clay brick wall 240 mm in cement mortar 1:3");
  });

  it("rejects files with no work items", async () => {
    await expect(importBoq("empty.csv", Buffer.from("hello\nworld"))).rejects.toThrow(BoqImportError);
    await expect(importBoq("bad.xml", Buffer.from("<a><b>"))).rejects.toThrow(BoqImportError);
  });
});

describe("export", () => {
  const items = [
    { project: "P1", document: "D1", code: "1", description: "=HYPERLINK(\"x\")", unit: "m2", quantity: 2, rate: 3, amount: 6, chapterCode: "C10", subchapterCode: "C10.02", confidence: 5, status: "AUTO", sourcePath: ["A", "B"] },
    { project: "P1", document: "D1", code: "2", description: "Excavation <deep> & wide", unit: "m3", quantity: 1, rate: 1, amount: 1, chapterCode: "C02", subchapterCode: "C02.02", confidence: 4, status: "CONFIRMED", sourcePath: [] },
  ];

  it("CSV neutralises formula injection and orders by the reference structure", async () => {
    const f = await exportItems(items, "csv");
    const text = f.body.toString("utf8");
    expect(text.indexOf("Excavation")).toBeLessThan(text.indexOf("HYPERLINK"));
    expect(text).toContain(`"'=HYPERLINK(""x"")"`);
  });

  it("XML groups by chapter/sub-chapter and escapes text", async () => {
    const f = await exportItems(items, "xml");
    const text = f.body.toString("utf8");
    expect(text).toContain('<chapter code="C02" name="Land conditioning">');
    expect(text).toContain("Excavation &lt;deep&gt; &amp; wide");
  });

  it("XLSX export can be imported back into i-BoQ", async () => {
    const f = await exportItems(items, "xlsx");
    const back = await importBoq("export.xlsx", f.body);
    expect(back.items).toHaveLength(2);
    expect(back.items.map((i) => i.quantity).sort()).toEqual([1, 2]);
  });
});
