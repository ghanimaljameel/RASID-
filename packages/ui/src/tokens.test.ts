import { describe, expect, it } from "vitest";
import { colors, MIN_TOUCH_TARGET_PX } from "./tokens.js";

describe("@rasid/ui tokens", () => {
  it("exposes the RASID navy + gold palette", () => {
    expect(colors.navy).toBe("#1A3A6B");
    expect(colors.gold).toBe("#C8961E");
  });

  it("enforces the 48px minimum touch target", () => {
    expect(MIN_TOUCH_TARGET_PX).toBe(48);
  });
});
