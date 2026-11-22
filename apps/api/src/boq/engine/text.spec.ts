import { describe, expect, it } from "vitest";
import { extractTerms, normalizeText, stem } from "./text";

describe("i-BoQ text preprocessing", () => {
  it("folds Arabic letter forms, diacritics and digits", () => {
    expect(normalizeText("الخَرسانة المسلّحة ٣٠")).toBe("الخرسانه المسلحه 30");
    expect(normalizeText("أعمال إنشائية")).toBe("اعمال انشاييه");
    expect(normalizeText("Hormigón  ARMADO")).toBe("hormigon armado");
  });

  it("keeps hamza words whole (NFKD would split أ into ا + combining hamza)", () => {
    expect(normalizeText("الأرضيات")).toBe("الارضيات");
    expect(normalizeText("مؤقت")).toBe("موقت");
  });

  it("stems light English and Arabic forms", () => {
    expect(stem("tiles")).toBe("tile");
    expect(stem("flooring")).toBe("floor");
    expect(stem("الجسور")).toBe("جسور");
    expect(stem("بالطابوق")).toBe("طابوق");
  });

  it("extracts ordered, de-duplicated terms without numbers, units or stop-words", () => {
    expect(extractTerms("Marble travertine flooring")).toEqual(["marble", "travertine", "floor"]);
    expect(extractTerms("Supply and install 2 No. PVC pipes 110 mm, pipes to be tested")).toEqual(["pvc", "pipe", "tested"]);
    expect(extractTerms("تبليط الأرضيات بالمرمر سمك 2 سم")).toEqual(["تبليط", "ارض", "مرمر", "سمك", "سم"]);
  });
});
