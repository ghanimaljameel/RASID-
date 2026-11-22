/**
 * i-BoQ classifier — the multi-criteria aggregation model of Martínez-Rojas,
 * Marín & Vila (2015/2016), §4.2.1 "The classification process":
 *
 *   1. extract the terms t of the work description δ;
 *   2. for every term and candidate node n compute three importances:
 *        I_f(t,n)  frequency — how typical t is of n compared with n's siblings,
 *                  learnt from a corpus of classified work descriptions;
 *        I_p(t)    position  — terms at the start of a description describe the
 *                  nature of the work: I_p = 1 − i/k for the i-th of k terms;
 *        I_e(t,n)  expert    — the experts' opinion that t indicates n;
 *   3. aggregate them into a general importance I_δ(t,n) = OWA_W1(I_f, I_p, I_e);
 *   4. aggregate the term importances into a node score  = OWA_W2(I_δ(t,n) ∀t);
 *   5. place δ in the node with the highest score.
 *
 * It runs at L2 (chapter) first and then again among the sub-chapters of the
 * winning chapter (L3), exactly as the paper describes.
 *
 * Extensions beyond the paper, all optional:
 *   - headings of the source BoQ (the item's original parents) are used as
 *     low-position context terms;
 *   - a reliability value (score × margin over the runner-up) feeds the
 *     red→green colour scale of the edition module (cautious by design);
 *   - `learn()` adds validated corrections to the model online (the paper's
 *     first future-work item).
 */

import { extractTerms } from "./text";
import { REFERENCE_STRUCTURE, type ReferenceChapter, type ReferenceNode } from "./reference";
import { SEED_CORPUS } from "./seed-corpus";

// ---------------------------------------------------------------------------
// OWA operator (Yager, 1988)
// ---------------------------------------------------------------------------

/**
 * Ordered weighted averaging. Values are sorted descending and the i-th
 * largest is weighted by w_i. When there are fewer values than weights the
 * weight vector is truncated and renormalised; extra values get weight 0.
 */
export function owa(values: number[], weights: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => b - a);
  const n = Math.min(sorted.length, weights.length);
  let wsum = 0;
  let acc = 0;
  for (let i = 0; i < n; i++) {
    acc += sorted[i]! * weights[i]!;
    wsum += weights[i]!;
  }
  return wsum > 0 ? acc / wsum : 0;
}

/** Yager's orness: 1 = pure max (OR), 0 = pure min (AND). */
export function orness(weights: number[]): number {
  const n = weights.length;
  if (n <= 1) return 1;
  const s = weights.reduce((a, b) => a + b, 0);
  return weights.reduce((acc, w, i) => acc + ((n - 1 - i) * w) / s, 0) / (n - 1);
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ClassifierOptions {
  /** OWA weights aggregating (I_f, I_p, I_e) → I_δ. Paper example: [0.5, 0.4, 0.1]. */
  termWeights: number[];
  /** OWA weights aggregating term importances → node score. */
  nodeWeights: number[];
  /** Laplace-style smoothing of the per-node document frequency. */
  smoothing: number;
  /** I_p given to context terms taken from the source BoQ headings. */
  headingPosition: number;
  /** Use the item's original headings as context (extension). */
  useSourceHeadings: boolean;
  /** Candidates returned per level. */
  topK: number;
}

export const DEFAULT_OPTIONS: ClassifierOptions = {
  termWeights: [0.5, 0.4, 0.1],
  nodeWeights: [0.5, 0.25, 0.15, 0.1],
  smoothing: 1,
  headingPosition: 0.25,
  useSourceHeadings: true,
  topK: 3,
};

export interface TrainingSample {
  text: string;
  chapterCode: string;
  subchapterCode: string;
  headings?: string[];
}

export interface TermImportance {
  term: string;
  If: number;
  Ip: number;
  Ie: number;
  I: number;
}

export interface Candidate {
  code: string;
  score: number;
}

export interface Classification {
  chapterCode: string | null;
  subchapterCode: string | null;
  chapterScore: number;
  subchapterScore: number;
  /** 0..1 — how much to trust the placement (score and margin, both levels). */
  reliability: number;
  /** 1 (red, check it) … 5 (green, reliable) — the edition module's colour scale. */
  confidence: 1 | 2 | 3 | 4 | 5;
  chapterCandidates: Candidate[];
  subchapterCandidates: Candidate[];
  terms: string[];
  /** Per-term breakdown for the chosen chapter (explainability). */
  explanation: TermImportance[];
}

interface TermInput {
  term: string;
  Ip: number;
}

/** One sibling group: the chapters, or the sub-chapters of one chapter. */
class SiblingGroup {
  /** node → term → document frequency */
  readonly df = new Map<string, Map<string, number>>();
  /** node → number of documents */
  readonly docs = new Map<string, number>();
  /** node → term → expert weight */
  readonly expert = new Map<string, Map<string, number>>();

  constructor(readonly nodes: string[]) {
    for (const n of nodes) {
      this.df.set(n, new Map());
      this.docs.set(n, 0);
      this.expert.set(n, new Map());
    }
  }

  addDocument(node: string, terms: Iterable<string>): void {
    const m = this.df.get(node);
    if (!m) return;
    this.docs.set(node, (this.docs.get(node) ?? 0) + 1);
    for (const t of new Set(terms)) m.set(t, (m.get(t) ?? 0) + 1);
  }

  addExpert(node: string, terms: string[], weight: number): void {
    const m = this.expert.get(node);
    if (!m) return;
    for (const t of terms) m.set(t, Math.max(m.get(t) ?? 0, weight));
  }

  private p(node: string, term: string, smoothing: number): number {
    const df = this.df.get(node)?.get(term) ?? 0;
    if (df === 0) return 0;
    return df / ((this.docs.get(node) ?? 0) + smoothing);
  }

  /**
   * Frequency importance I_f(t,n): the geometric mean of
   *   typicality  p(t|n) / max_s p(t|s)   (t is as frequent in n as anywhere)
   *   exclusivity p(t|n) / Σ_s p(t|s)     (t is not spread over the siblings)
   * A term exclusive to n scores 1; a term spread evenly over k siblings
   * scores 1/√k; a term rarer in n than in a sibling scores low.
   */
  frequency(node: string, term: string, smoothing: number): number {
    const pn = this.p(node, term, smoothing);
    if (pn === 0) return 0;
    let max = 0;
    let sum = 0;
    for (const s of this.nodes) {
      const ps = this.p(s, term, smoothing);
      if (ps > max) max = ps;
      sum += ps;
    }
    return Math.sqrt((pn / max) * (pn / sum));
  }

  expertImportance(node: string, term: string): number {
    return this.expert.get(node)?.get(term) ?? 0;
  }
}

// ---------------------------------------------------------------------------
// Classifier
// ---------------------------------------------------------------------------

export class BoqClassifier {
  readonly options: ClassifierOptions;
  private readonly chapters: SiblingGroup;
  private readonly subGroups = new Map<string, SiblingGroup>();
  private readonly subToChapter = new Map<string, string>();
  private sampleCount = 0;

  constructor(
    readonly reference: ReferenceChapter[] = REFERENCE_STRUCTURE,
    options: Partial<ClassifierOptions> = {},
  ) {
    this.options = { ...DEFAULT_OPTIONS, ...options };
    this.chapters = new SiblingGroup(reference.map((c) => c.code));
    for (const c of reference) {
      const g = new SiblingGroup(c.subchapters.map((s) => s.code));
      this.subGroups.set(c.code, g);
      this.applyExpert(this.chapters, c);
      for (const s of c.subchapters) {
        this.subToChapter.set(s.code, c.code);
        this.applyExpert(g, s);
        // Sub-chapter vocabulary is also (weaker) evidence for its chapter.
        this.chapters.addExpert(c.code, extractTerms(s.strong, 200), 0.8);
      }
    }
  }

  /** Classifier trained on the built-in seed corpus plus any extra samples. */
  static withSeedCorpus(
    extra: TrainingSample[] = [],
    options: Partial<ClassifierOptions> = {},
    reference: ReferenceChapter[] = REFERENCE_STRUCTURE,
  ): BoqClassifier {
    const clf = new BoqClassifier(reference, options);
    for (const [sub, text] of SEED_CORPUS) {
      const chapter = clf.chapterOf(sub);
      if (chapter) clf.learn({ text, chapterCode: chapter, subchapterCode: sub });
    }
    for (const s of extra) clf.learn(s);
    return clf;
  }

  get trainingSize(): number {
    return this.sampleCount;
  }

  chapterOf(subchapterCode: string): string | undefined {
    return this.subToChapter.get(subchapterCode);
  }

  private applyExpert(group: SiblingGroup, node: ReferenceNode): void {
    group.addExpert(node.code, extractTerms(node.strong, 200), 1);
    if (node.weak) group.addExpert(node.code, extractTerms(node.weak, 200), 0.5);
  }

  /** Learning stage: add one classified work description to the model. */
  learn(sample: TrainingSample): void {
    if (this.subToChapter.get(sample.subchapterCode) !== sample.chapterCode) return;
    const terms = extractTerms(sample.text);
    if (terms.length === 0) return;
    this.chapters.addDocument(sample.chapterCode, terms);
    this.subGroups.get(sample.chapterCode)?.addDocument(sample.subchapterCode, terms);
    this.sampleCount++;
  }

  /** Terms with their position importance (description first, headings after). */
  private termInputs(text: string, headings: string[] = []): TermInput[] {
    const own = extractTerms(text);
    const k = own.length;
    const out: TermInput[] = own.map((term, i) => ({ term, Ip: 1 - i / k }));
    if (this.options.useSourceHeadings && headings.length > 0) {
      const seen = new Set(own);
      for (const h of headings) {
        for (const term of extractTerms(h, 12)) {
          if (seen.has(term)) continue;
          seen.add(term);
          out.push({ term, Ip: this.options.headingPosition });
        }
      }
    }
    return out;
  }

  private importances(group: SiblingGroup, node: string, inputs: TermInput[]): TermImportance[] {
    const { termWeights, smoothing } = this.options;
    return inputs.map(({ term, Ip }) => {
      const If = group.frequency(node, term, smoothing);
      const Ie = group.expertImportance(node, term);
      // Position alone is not evidence for a node: a term never seen in n and
      // not named by the experts for n contributes nothing to n's score.
      const I = If === 0 && Ie === 0 ? 0 : owa([If, Ip, Ie], termWeights);
      return { term, If, Ip, Ie, I };
    });
  }

  private rank(group: SiblingGroup, inputs: TermInput[]): Candidate[] {
    return group.nodes
      .map((code) => ({
        code,
        score: owa(
          this.importances(group, code, inputs).map((x) => x.I),
          this.options.nodeWeights,
        ),
      }))
      .sort((a, b) => b.score - a.score);
  }

  classify(text: string, headings: string[] = []): Classification {
    const inputs = this.termInputs(text, headings);
    const terms = inputs.map((x) => x.term);
    const empty: Classification = {
      chapterCode: null,
      subchapterCode: null,
      chapterScore: 0,
      subchapterScore: 0,
      reliability: 0,
      confidence: 1,
      chapterCandidates: [],
      subchapterCandidates: [],
      terms,
      explanation: [],
    };
    if (inputs.length === 0) return empty;

    const chapterRank = this.rank(this.chapters, inputs);
    const bestChapter = chapterRank[0]!;
    if (bestChapter.score <= 0) return { ...empty, chapterCandidates: chapterRank.slice(0, this.options.topK) };

    const subGroup = this.subGroups.get(bestChapter.code)!;
    const subRank = this.rank(subGroup, inputs);
    let bestSub = subRank[0]!;
    // No sub-chapter evidence at all: fall back to the most populated one.
    if (bestSub.score <= 0) {
      const byDocs = [...subGroup.nodes].sort(
        (a, b) => (subGroup.docs.get(b) ?? 0) - (subGroup.docs.get(a) ?? 0),
      );
      bestSub = { code: byDocs[0]!, score: 0 };
    }

    const rc = reliabilityOf(chapterRank);
    const rs = subGroup.nodes.length === 1 ? rc : reliabilityOf(subRank);
    // Sub-chapter uncertainty weighs less: a wrong sub-chapter inside the
    // right chapter is a cheaper mistake than a wrong chapter.
    const reliability = Math.min(rc, 0.4 * rc + 0.6 * rs);

    return {
      chapterCode: bestChapter.code,
      subchapterCode: bestSub.code,
      chapterScore: round(bestChapter.score),
      subchapterScore: round(bestSub.score),
      reliability: round(reliability),
      confidence: confidenceBand(reliability),
      chapterCandidates: chapterRank.slice(0, this.options.topK).map(roundCandidate),
      subchapterCandidates: subRank.slice(0, this.options.topK).map(roundCandidate),
      terms,
      explanation: this.importances(this.chapters, bestChapter.code, inputs).map((x) => ({
        term: x.term,
        If: round(x.If),
        Ip: round(x.Ip),
        Ie: round(x.Ie),
        I: round(x.I),
      })),
    };
  }
}

/**
 * Reliability of a ranking: the winner's score discounted when the runner-up
 * is close. relMargin = (s1 − s2) / s1; at relMargin ≥ 0.5 there is no
 * discount, at 0 the score is halved. Deliberately cautious — the paper's
 * colour function "tends to assign warning colours when in doubt".
 */
export function reliabilityOf(rank: Candidate[]): number {
  const s1 = rank[0]?.score ?? 0;
  if (s1 <= 0) return 0;
  const s2 = rank[1]?.score ?? 0;
  const relMargin = (s1 - s2) / s1;
  return s1 * (0.5 + 0.5 * Math.min(1, relMargin / 0.5));
}

/** Map reliability to the five-colour scale (1 red … 5 green). */
export function confidenceBand(r: number): 1 | 2 | 3 | 4 | 5 {
  if (r >= 0.6) return 5;
  if (r >= 0.45) return 4;
  if (r >= 0.32) return 3;
  if (r >= 0.2) return 2;
  return 1;
}

function round(x: number): number {
  return Math.round(x * 1000) / 1000;
}

function roundCandidate(c: Candidate): Candidate {
  return { code: c.code, score: round(c.score) };
}
