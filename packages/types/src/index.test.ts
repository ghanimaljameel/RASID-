import { describe, expect, it } from "vitest";
import { HealthResponse, LOCALES, ROLES } from "./index.js";

describe("@rasid/types", () => {
  it("exposes the seven roles from the spec", () => {
    expect(ROLES).toHaveLength(7);
    expect(ROLES).toContain("FOREMAN");
    expect(ROLES).toContain("SUPER_ADMIN");
  });

  it("defaults the locale set to ar + en", () => {
    expect(LOCALES).toEqual(["ar", "en"]);
  });

  it("validates a well-formed health response", () => {
    const parsed = HealthResponse.safeParse({
      status: "ok",
      service: "rasid-api",
      version: "0.0.0",
      timestamp: new Date().toISOString(),
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects a malformed health response", () => {
    expect(HealthResponse.safeParse({ status: "down" }).success).toBe(false);
  });
});
