/**
 * i-BoQ command-line tools.
 *
 *   pnpm --filter @rasid/api boq:eval      accuracy on the held-out set (paper Table 2 style)
 *   pnpm --filter @rasid/api boq:samples   write the sample BoQs to tools/boq-samples/
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { BoqClassifier } from "../src/boq/engine/classifier";
import { HOLDOUT } from "../src/boq/engine/holdout";
import * as S from "../src/boq/engine/samples";

function evaluate(): void {
  const clf = BoqClassifier.withSeedCorpus();
  let chapter = 0;
  let sub = 0;
  const bands = new Map<number, { n: number; ok: number }>();
  const misses: string[] = [];
  for (const [code, text] of HOLDOUT) {
    const r = clf.classify(text);
    const okC = r.chapterCode === code.slice(0, 3);
    const okS = r.subchapterCode === code;
    if (okC) chapter++;
    if (okS) sub++;
    const b = bands.get(r.confidence) ?? { n: 0, ok: 0 };
    b.n++;
    if (okS) b.ok++;
    bands.set(r.confidence, b);
    if (!okS) misses.push(`  ${okC ? "sub " : "CHAP"}  expected ${code}, got ${r.subchapterCode ?? "—"} (colour ${r.confidence})  ${text}`);
  }
  const n = HOLDOUT.length;
  console.log(`i-BoQ classifier — ${clf.trainingSize} training descriptions, ${n} held-out descriptions\n`);
  console.log(`  chapter accuracy      ${((100 * chapter) / n).toFixed(1)} %   (paper: 92.4 %)`);
  console.log(`  sub-chapter accuracy  ${((100 * sub) / n).toFixed(1)} %   (paper: 91.1 %)\n`);
  console.log("  colour  items  correct");
  for (const level of [5, 4, 3, 2, 1]) {
    const b = bands.get(level) ?? { n: 0, ok: 0 };
    console.log(`  ${level}       ${String(b.n).padStart(5)}  ${b.n ? ((100 * b.ok) / b.n).toFixed(0).padStart(5) + " %" : "     —"}`);
  }
  if (misses.length) console.log(`\nMisplaced:\n${misses.join("\n")}`);
}

async function samples(): Promise<void> {
  const dir = join(__dirname, "..", "..", "..", "tools", "boq-samples");
  mkdirSync(dir, { recursive: true });
  const files: Array<[string, Buffer]> = [
    ["project-a-english.xlsx", await S.sampleEnglishXlsx()],
    ["project-b-arabic.xlsx", await S.sampleArabicXlsx()],
    ["project-c-headerless.csv", S.sampleHeaderlessCsv()],
    ["project-d-gaeb.xml", S.sampleGaebXml()],
    ["project-e-flat.xml", S.sampleFlatXml()],
  ];
  for (const [name, buf] of files) writeFileSync(join(dir, name), buf);
  console.log(`wrote ${files.length} sample BoQs to ${dir}`);
}

const cmd = process.argv[2];
if (cmd === "eval") evaluate();
else if (cmd === "samples") void samples();
else {
  console.error("usage: boq-tools.ts eval | samples");
  process.exitCode = 1;
}
