import { describe, expect, it } from "vitest";
import { BoqClassifier, confidenceBand, orness, owa, reliabilityOf } from "./classifier";
import { HOLDOUT } from "./holdout";
import { REFERENCE_STRUCTURE } from "./reference";
import { SEED_CORPUS } from "./seed-corpus";

describe("OWA operator", () => {
  it("reproduces the paper's worked example (travertine, chapter 1)", () => {
    // I_f = 0.95, I_p = 0.67, I_e = 0.9, W = [0.5, 0.4, 0.1] → 0.90
    expect(owa([0.95, 0.67, 0.9], [0.5, 0.4, 0.1])).toBeCloseTo(0.95 * 0.5 + 0.9 * 0.4 + 0.67 * 0.1, 6);
    expect(owa([0.95, 0.67, 0.9], [0.5, 0.4, 0.1])).toBeCloseTo(0.9, 2);
  });

  it("reorders values before weighting and renormalises short inputs", () => {
    expect(owa([0.2, 0.8], [1, 0])).toBe(0.8); // max
    expect(owa([0.2, 0.8], [0, 1])).toBe(0.2); // min
    expect(owa([0.6], [0.5, 0.25, 0.15, 0.1])).toBeCloseTo(0.6, 9);
    expect(owa([], [1])).toBe(0);
  });

  it("measures orness (OR-like vs AND-like)", () => {
    expect(orness([1, 0, 0])).toBe(1);
    expect(orness([0, 0, 1])).toBe(0);
    expect(orness([1 / 3, 1 / 3, 1 / 3])).toBeCloseTo(0.5, 9);
    expect(orness([0.5, 0.4, 0.1])).toBeCloseTo(0.7, 9);
  });
});

describe("reliability and colour scale", () => {
  it("discounts close runner-ups and maps to five bands", () => {
    expect(reliabilityOf([{ code: "a", score: 0.8 }, { code: "b", score: 0.2 }])).toBeCloseTo(0.8, 9);
    expect(reliabilityOf([{ code: "a", score: 0.8 }, { code: "b", score: 0.8 }])).toBeCloseTo(0.4, 9);
    expect(reliabilityOf([])).toBe(0);
    expect([0.9, 0.5, 0.35, 0.25, 0.1].map(confidenceBand)).toEqual([5, 4, 3, 2, 1]);
  });
});

describe("BoqClassifier", () => {
  const clf = BoqClassifier.withSeedCorpus();

  it("is trained on the seed corpus and covers every reference sub-chapter", () => {
    expect(clf.trainingSize).toBe(SEED_CORPUS.length);
    const covered = new Set(SEED_CORPUS.map(([s]) => s));
    for (const c of REFERENCE_STRUCTURE) for (const s of c.subchapters) expect(covered.has(s.code)).toBe(true);
  });

  it("places the paper's Fig. 5 examples", () => {
    const d1 = clf.classify("Marble travertine flooring");
    expect(d1.chapterCode).toBe("C10");
    expect(d1.subchapterCode).toBe("C10.02");
    // position importance I_p = 1 − i/k
    expect(d1.explanation.map((e) => e.Ip)).toEqual([1, 0.667, 0.333]);

    expect(clf.classify("Excavation..").chapterCode).toBe("C02");
    expect(clf.classify("To clear of scrub and clearing the land surface, by mechanical means...").subchapterCode).toBe("C02.01");
  });

  it("places the same task identically whatever its original location (paper Table 1)", () => {
    // Project 1 has it at level 2 under "Land preparation"; project 2 at level 3 under "Earthworks > Preliminary actions".
    const p1 = clf.classify("To clear of scrub and clearance made by manual resources", ["Land preparation"]);
    const p2 = clf.classify("To clean the scrub by manual means", ["Earthworks", "Preliminary actions"]);
    expect(p1.subchapterCode).toBe("C02.01");
    expect(p2.subchapterCode).toBe(p1.subchapterCode);
  });

  it("classifies Arabic work descriptions", () => {
    expect(clf.classify("صب خرسانة النظافة تحت القواعد").subchapterCode).toBe("C04.01");
    expect(clf.classify("تجهيز ونصب شبابيك ألمنيوم").subchapterCode).toBe("C12.01");
    expect(clf.classify("صبغ الجدران الداخلية بالبلاستك").subchapterCode).toBe("C14.01");
  });

  it("returns an unclassified, red result when there is no evidence", () => {
    const r = clf.classify("1234 — 56");
    expect(r.chapterCode).toBeNull();
    expect(r.confidence).toBe(1);
  });

  it("reaches paper-level accuracy on the held-out set (paper: 92.4% chapter, 91.1% sub-chapter)", () => {
    let chapter = 0;
    let sub = 0;
    for (const [code, text] of HOLDOUT) {
      const r = clf.classify(text);
      if (r.chapterCode === code.slice(0, 3)) chapter++;
      if (r.subchapterCode === code) sub++;
    }
    expect(chapter / HOLDOUT.length).toBeGreaterThanOrEqual(0.88);
    expect(sub / HOLDOUT.length).toBeGreaterThanOrEqual(0.85);
  });

  it("green placements are more often right than yellow/red ones (the colour scale is informative)", () => {
    const right: number[][] = [[], []];
    for (const [code, text] of HOLDOUT) {
      const r = clf.classify(text);
      right[r.confidence >= 4 ? 0 : 1]!.push(r.subchapterCode === code ? 1 : 0);
    }
    const rate = (a: number[]) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);
    expect(rate(right[0]!)).toBeGreaterThan(0.9);
    expect(rate(right[0]!)).toBeGreaterThan(rate(right[1]!));
  });

  it("learns from user corrections", () => {
    const fresh = BoqClassifier.withSeedCorpus();
    const text = "Gabion retaining baskets filled with stone";
    const before = fresh.classify(text);
    for (let i = 0; i < 3; i++) {
      fresh.learn({ text: `Gabion baskets type ${i} filled with stone`, chapterCode: "C19", subchapterCode: "C19.03" });
    }
    const after = fresh.classify(text);
    expect(after.subchapterCode).toBe("C19.03");
    expect(after.chapterScore).toBeGreaterThanOrEqual(before.chapterScore);
  });

  it("ignores training samples whose sub-chapter is not in the chapter", () => {
    const fresh = new BoqClassifier();
    fresh.learn({ text: "anything", chapterCode: "C02", subchapterCode: "C10.02" });
    expect(fresh.trainingSize).toBe(0);
  });
});
