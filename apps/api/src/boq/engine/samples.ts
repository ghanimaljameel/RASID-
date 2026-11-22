/**
 * Sample BoQs in deliberately different layouts and languages — the
 * heterogeneity problem of the paper's §3 in miniature. Used by the tests, the
 * demo seed and `pnpm --filter @rasid/api boq:samples` (writes them to
 * tools/boq-samples/ for manual upload).
 */

import ExcelJS from "exceljs";

/**
 * Project A — English, priced, header row, bold "BILL" headings, split rows,
 * sub-totals, two sheets (one per bill), title rows above the header.
 */
export async function sampleEnglishXlsx(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const bills: Array<[string, Array<[string, string, string?, number?, number?]>]> = [
    [
      "Bill 1 - Substructure",
      [
        ["", "BILL No. 1 — EARTHWORKS"],
        ["1.1", "Clear site of scrub and vegetation by mechanical means", "m2", 1200, 1500],
        ["1.2", "Excavation for foundations in any kind of soil not exceeding 2 m deep", "m3", 640, 9000],
        ["1.3", "Backfilling around foundations with selected material compacted in layers", "m3", 410, 7000],
        ["1.4", "Cart away surplus excavated material off site", "m3", 230, 4500],
        ["", "Sub-total carried to summary"],
        ["", "BILL No. 2 — CONCRETE WORK"],
        ["2.1", "Plain concrete blinding 100 mm thick under footings", "m3", 38, 95000],
        ["2.2", "Reinforced concrete in isolated footings grade C30", "m3", 156, 185000],
        ["2.3", "Reinforced concrete ground beams 300x600 mm", "m3", 44, 195000],
        ["2.4", "High tensile steel reinforcement bars, cut, bent and fixed", "ton", 21.5, 1250000],
      ],
    ],
    [
      "Bill 2 - Superstructure",
      [
        ["", "BILL No. 3 — FRAME"],
        ["3.1", "Reinforced concrete columns grade C35", "m3", 62, 210000],
        ["3.2", "Reinforced concrete suspended slab 200 mm thick", "m3", 180, 200000],
        ["3.3", "Formwork to soffits of suspended slabs", "m2", 900, 18000],
        ["", "BILL No. 4 — FINISHES"],
        ["4.1", "Cement sand plaster 20 mm to internal walls", "m2", 2400, 9500],
        ["4.2", "Porcelain floor tiles 60x60 cm laid on adhesive", "m2", 850, 32000],
        ["4.3", "Plastic emulsion paint to internal walls, three coats", "m2", 2400, 4500],
        ["4.4", "Aluminium sliding windows with double glazing", "m2", 120, 210000],
        ["", "BILL No. 5 — ELECTRICAL"],
        ["5.1", "Single light point complete with PVC conduit, 1.5 mm2 copper wiring and switch", "No", 140, 45000],
        ["5.2", "Double socket outlet 13A including wiring", "No", 96, 52000],
      ],
    ],
  ];
  for (const [name, rows] of bills) {
    const ws = wb.addWorksheet(name);
    ws.addRow(["KARBALA GRAND DEVELOPMENT — BILL OF QUANTITIES"]).font = { bold: true, size: 14 };
    ws.addRow(["Contract No. KGD/2026/04"]);
    ws.addRow([]);
    ws.addRow(["Item", "Description", "Unit", "Qty", "Rate (IQD)", "Amount (IQD)"]).font = { bold: true };
    for (const [code, desc, unit, qty, rate] of rows) {
      if (!unit) {
        const r = ws.addRow([code, desc]);
        if (!desc.toLowerCase().startsWith("sub-total")) r.font = { bold: true };
        continue;
      }
      ws.addRow([code, desc, unit, qty, rate, { formula: `D${ws.rowCount + 1}*E${ws.rowCount + 1}`, result: (qty ?? 0) * (rate ?? 0) }]);
    }
    ws.getColumn(2).width = 70;
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}

/**
 * Project B — Arabic, different column order (amount first, RTL style),
 * chapters marked "الباب", sub-sections without codes, Arabic-Indic digits.
 */
export async function sampleArabicXlsx(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("جدول الكميات");
  ws.views = [{ rightToLeft: true }];
  ws.addRow(["جدول كميات مشروع مدرسة ابتدائية — ١٨ صف"]);
  ws.addRow([]);
  ws.addRow(["ت", "وصف الفقرة", "الوحدة", "الكمية", "سعر الوحدة (دينار)", "المبلغ الكلي"]).font = { bold: true };
  const rows: Array<[string, string, string?, string?, number?]> = [
    ["", "الباب الأول: أعمال الحفر والدفن"],
    ["١", "حفر الموقع بالآلات لمنسوب الأسس في أي نوع من التربة", "م3", "٨٥٠", 8500],
    ["٢", "الدفن بالسبيس على طبقات مع الرش والحدل", "م3", "٤٢٠", 12000],
    ["", "الباب الثاني: الأعمال الخرسانية"],
    ["", "الأسس"],
    ["٣", "صب خرسانة النظافة تحت الأسس بسمك 10 سم", "م3", "٤٥", 90000],
    ["٤", "خرسانة مسلحة للقواعد المنفردة", "م3", "١٢٠", 180000],
    ["", "الهيكل"],
    ["٥", "صب خرسانة مسلحة للأعمدة والجسور", "م3", "٩٥", 205000],
    ["٦", "تجهيز وتنصيب حديد التسليح المشوش", "طن", "٣٢٫٥", 1200000],
    ["", "الباب الثالث: أعمال البناء والإنهاءات"],
    ["٧", "بناء جدران بالطابوق سمك 24 سم بمونة السمنت", "م3", "٣١٠", 95000],
    ["٨", "لبخ الجدران الداخلية بالجص والبورك", "م2", "٤٢٠٠", 7000],
    ["٩", "تبليط الأرضيات بالكاشي الموزائيك", "م2", "١٦٠٠", 22000],
    ["١٠", "صبغ الجدران بالبلاستك ثلاثة أوجه", "م2", "٤٢٠٠", 4000],
    ["١١", "عزل السطح المائي برولات البتومين طبقتين", "م2", "١٠٥٠", 15000],
    ["", "الباب الرابع: الأعمال الكهربائية والصحية"],
    ["١٢", "نقطة إنارة مع الأنابيب والأسلاك والسويج", "نقطة", "٢٢٠", 40000],
    ["١٣", "تجهيز ونصب مغسلة يد مع الحنفية والملحقات", "عدد", "٣٦", 150000],
    ["١٤", "تجهيز ونصب مكيف سبلت 2 طن", "عدد", "٢٠", 1100000],
    ["", "المجموع الكلي"],
  ];
  for (const [code, desc, unit, qty, rate] of rows) {
    if (!unit) {
      const r = ws.addRow([code, desc]);
      if (desc.startsWith("الباب")) r.font = { bold: true };
      continue;
    }
    ws.addRow([code, desc, unit, qty, rate, null]);
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}

/**
 * Project C — headerless CSV, semicolon-delimited, decimal commas,
 * hierarchical codes (2 → 2.1 → 2.1.1), wording close to the paper's Table 1.
 */
export function sampleHeaderlessCsv(): Buffer {
  const lines = [
    "1;Land preparation;;;",
    "1.1;Preliminary actions;;;",
    "1.1.1;To clean the scrub by manual means;m2;850,00;1,20",
    "1.1.2;Excavation of land in open area by mechanical means;m3;1.240,50;6,75",
    "2;Sanitation;;;",
    "2.1;Collector of PVC terrain D=160 mm buried in trench, with joints;m;120,00;21,54",
    "2.2;Registrable brick arqueta 51x51 cm with cast iron cover;u;8,00;145,30",
    "3;Masonry and partitions;;;",
    "3.1;Hollow brick partition for internal division 7 cm;m2;640,00;14,10",
    "3.2;Facing brickwork in external walls 1/2 foot;m2;410,00;32,80",
    "4;Carpentry;;;",
    "4.1;Door block with leaf of pine 72.5x203 cm;u;18,00;210,00",
  ];
  return Buffer.from(lines.join("\n"), "utf8");
}

/** Project D — GAEB-DA-XML-like structure (nested categories, deep text). */
export function sampleGaebXml(): Buffer {
  const item = (rno: string, qty: string, qu: string, up: string, text: string) => `
          <Item RNoPart="${rno}">
            <Qty>${qty}</Qty><QU>${qu}</QU><UP>${up}</UP>
            <Description><CompleteText><OutlineText><OutlTxt><TextOutlTxt><span>${text}</span></TextOutlTxt></OutlTxt></OutlineText></CompleteText></Description>
          </Item>`;
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<GAEB xmlns="http://www.gaeb.de/GAEB_DA_XML/200407">
  <Award>
    <BoQ>
      <BoQInfo><Name>Hospital extension</Name></BoQInfo>
      <BoQBody>
        <BoQCtgy RNoPart="01">
          <LblTx><span>Roof works</span></LblTx>
          <BoQBody><Itemlist>
            ${item("010", "540.000", "m2", "28.50", "Bituminous waterproofing membrane 4 mm, torch applied in two layers")}
            ${item("020", "540.000", "m2", "19.00", "Extruded polystyrene thermal insulation board 50 mm")}
            ${item("030", "96.000", "m", "41.00", "Precast concrete coping to parapet walls")}
          </Itemlist></BoQBody>
        </BoQCtgy>
        <BoQCtgy RNoPart="02">
          <LblTx><span>Mechanical installations</span></LblTx>
          <BoQBody><Itemlist>
            ${item("010", "12.000", "No", "2150.00", "Split air conditioner 2 ton including copper piping and drain")}
            ${item("020", "30.000", "No", "185.00", "Addressable smoke detector with base")}
            ${item("030", "2.000", "No", "38500.00", "Passenger lift 8 persons, 630 kg")}
          </Itemlist></BoQBody>
        </BoQCtgy>
      </BoQBody>
    </BoQ>
  </Award>
</GAEB>`;
  return Buffer.from(xml, "utf8");
}

/** Project E — flat in-house XML with attributes and its own vocabulary. */
export function sampleFlatXml(): Buffer {
  const xml = `<?xml version="1.0"?>
<estimate project="Villa 12">
  <section title="External works">
    <line ref="E1" uom="m2" quantity="300" price="18">Interlocking concrete paving blocks 80 mm</line>
    <line ref="E2" uom="m" quantity="140" price="9.5">Precast concrete kerbs 15x30 cm</line>
  </section>
  <section title="Joinery">
    <line ref="J1" uom="No" quantity="14" price="260">Flush timber door with frame and architraves</line>
    <line ref="J2" uom="m" quantity="9" price="410">Kitchen cabinets with granite worktop</line>
  </section>
</estimate>`;
  return Buffer.from(xml, "utf8");
}
