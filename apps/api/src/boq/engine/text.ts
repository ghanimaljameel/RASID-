/**
 * i-BoQ text preprocessing (Martínez-Rojas et al., 2016, §4.2.1 step 1:
 * "a semantic and syntactic preprocessing of the text in order to extract the
 * terms of the work descriptions").
 *
 * Works for English, Arabic and Spanish wording: Unicode normalisation, Arabic
 * letter-form folding, stop-word removal and a light stemmer. Terms keep their
 * order of first appearance because the position dimension (I_p) needs it.
 */

const ARABIC_DIACRITICS = /[ً-ْٰـ]/g; // tashkeel + superscript alef + tatweel
const LATIN_MARKS = /[̀-ͯ]/g;
const ARABIC_INDIC = "٠١٢٣٤٥٦٧٨٩";
const PERSIAN_INDIC = "۰۱۲۳۴۵۶۷۸۹";

/** Fold Arabic-Indic / Persian digits to Latin. */
export function foldDigits(s: string): string {
  return s.replace(/[٠-٩۰-۹]/g, (d) => {
    const i = ARABIC_INDIC.indexOf(d);
    return String(i >= 0 ? i : PERSIAN_INDIC.indexOf(d));
  });
}

/**
 * Canonical form used for matching and for the stored search column:
 * lower-case, accents stripped, Arabic hamza/alef/taa-marbuta/yaa folded.
 */
export function normalizeText(input: string): string {
  // Fold Arabic letter forms BEFORE NFKD, which would otherwise split أ into
  // ا + a combining hamza and break the word.
  return foldDigits(input)
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .normalize("NFKD")
    .replace(LATIN_MARKS, "")
    .replace(ARABIC_DIACRITICS, "")
    .replace(/²/g, "2")
    .replace(/³/g, "3")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

const STOPWORDS = new Set(
  [
    // English
    "a an and are as at be by for from has in including include includes into is it its of on or per the to with within without all any each other such that this these those which where as including complete completed etc nos no ref item items work works supply supplying supplied provide providing provided install installing installed installation fix fixing fixed lay laying laid execute execution executed carry carrying out make making made according specification specifications drawing drawings approved engineer required requirement including necessary type size sizes all as shown",
    // Arabic (already normalised: ة→ه, ى→ي, أ→ا)
    "في من الي علي عن مع او و ثم ان كل حسب بموجب ذلك هذه هذا التي الذي الذين لكل جميع مع مثل عند تحت فوق بين داخل خارج حيث كما ايضا بما وفق وفقا طبقا تجهيز توريد تنفيذ عمل اعمال القيام وتركيب تركيب وتنفيذ وتجهيز بشكل المهندس المخططات المواصفات المطلوبه المطلوب اللازمه اللازم المشرف حسب الفقره فقره مختلف مختلفه نوع قياس",
    // BoQ structure words that appear in headings and carry no trade meaning
    "bill section part chapter division schedule summary first second third fourth fifth sixth باب الباب فصل الفصل قسم القسم جزء الجزء اول الاول ثاني الثاني ثالث الثالث رابع الرابع خامس الخامس سادس السادس جدول الكميات",
    // Spanish (the original i-BoQ corpus language)
    "de del la el los las y o en con para por un una unos unas al se su sus segun incluso incluido totalmente terminado medida medido ejecutado colocado colocada",
  ]
    .join(" ")
    .split(/\s+/)
    .map(normalizeText),
);

const UNIT_TOKENS = new Set(
  ["mm", "cm", "m", "km", "kg", "t", "ton", "tons", "nr", "no", "ls", "ea", "pcs", "pc", "lm", "ml", "m2", "m3", "sqm", "cum"].map(
    normalizeText,
  ),
);

/** Very light English stemmer: plural and common derivational endings. */
function stemLatin(w: string): string {
  if (w.length <= 4) return w;
  const rules: Array<[RegExp, string]> = [
    [/ies$/, "y"],
    [/(ss)es$/, "$1"],
    [/(ch|sh|x|z)es$/, "$1"],
    [/([^s])s$/, "$1"],
  ];
  for (const [re, rep] of rules) {
    if (re.test(w)) {
      w = w.replace(re, rep);
      break;
    }
  }
  if (w.length > 6) {
    for (const suf of ["ing", "ings", "ed"]) {
      if (w.endsWith(suf) && w.length - suf.length >= 4) return w.slice(0, -suf.length);
    }
  }
  return w;
}

/** Light Arabic stemmer: common prefixes (ال/وال/بال/…) and plural suffixes. */
function stemArabic(w: string): string {
  for (const p of ["وبال", "وال", "بال", "كال", "فال", "لل", "ال"]) {
    if (w.startsWith(p) && w.length - p.length >= 3) {
      w = w.slice(p.length);
      break;
    }
  }
  if (w.length >= 5 && w.startsWith("و")) w = w.slice(1);
  for (const s of ["يات", "ات", "ون", "ين", "ها", "ه"]) {
    if (w.endsWith(s) && w.length - s.length >= 3) {
      w = w.slice(0, -s.length);
      break;
    }
  }
  return w;
}

const ARABIC_RE = /[؀-ۿ]/;

export function stem(token: string): string {
  return ARABIC_RE.test(token) ? stemArabic(token) : stemLatin(token);
}

/** Tokenise to normalised word tokens (no filtering). */
export function tokenize(text: string): string[] {
  return normalizeText(text).match(/[\p{L}\p{N}]+/gu) ?? [];
}

/** True when a token carries no classification signal (numbers, units, stop-words). */
function isNoise(tok: string): boolean {
  if (tok.length < 2) return true;
  if (/\d/.test(tok)) return true; // sizes, codes, standards numbers
  if (STOPWORDS.has(tok)) return true;
  if (UNIT_TOKENS.has(tok)) return true;
  return false;
}

/**
 * Extract the ordered, de-duplicated terms of a work description.
 * `maxTerms` bounds very long specification paragraphs — the opening words
 * carry the nature of the work (the reason I_p exists).
 */
export function extractTerms(text: string, maxTerms = 40): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const tok of tokenize(text)) {
    if (isNoise(tok)) continue;
    const s = stem(tok);
    if (s.length < 2 || STOPWORDS.has(s) || seen.has(s)) continue;
    seen.add(s);
    out.push(s);
    if (out.length >= maxTerms) break;
  }
  return out;
}
