import { describe, expect, it } from "vitest";
import { DEFAULT_LOCALE, dictionaries, dir } from "./index.js";

describe("@rasid/i18n", () => {
  it("defaults to Arabic", () => {
    expect(DEFAULT_LOCALE).toBe("ar");
  });

  it("marks Arabic as RTL and English as LTR", () => {
    expect(dir("ar")).toBe("rtl");
    expect(dir("en")).toBe("ltr");
  });

  it("keeps ar and en dictionaries structurally in sync", () => {
    const keys = (o: object): string[] =>
      Object.entries(o).flatMap(([k, v]) =>
        v && typeof v === "object"
          ? keys(v as object).map((c) => `${k}.${c}`)
          : [k],
      );
    expect(keys(dictionaries.ar).sort()).toEqual(keys(dictionaries.en).sort());
  });
});
