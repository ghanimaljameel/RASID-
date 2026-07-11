import { z } from "zod";

export * from "./enums";

/** Supported UI locales. `ar` is the product default (spec §3). */
export const LOCALES = ["ar", "en"] as const;
export type Locale = (typeof LOCALES)[number];

/** Health check response returned by `GET /api/v1/health`. */
export const HealthResponse = z.object({
  status: z.literal("ok"),
  service: z.string(),
  version: z.string(),
  timestamp: z.string(),
});
export type HealthResponse = z.infer<typeof HealthResponse>;
