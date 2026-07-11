import ar from "./locales/ar.json";
import en from "./locales/en.json";

export const LOCALES = ["ar", "en"] as const;
export type Locale = (typeof LOCALES)[number];

/** Default product locale (spec §3). */
export const DEFAULT_LOCALE: Locale = "ar";

/** Locales that render right-to-left. */
export const RTL_LOCALES: readonly Locale[] = ["ar"];

export const resources = {
  ar: { translation: ar },
  en: { translation: en },
} as const;

export const dictionaries = { ar, en } as const;

/** Text direction for a given locale. */
export function dir(locale: Locale): "rtl" | "ltr" {
  return RTL_LOCALES.includes(locale) ? "rtl" : "ltr";
}

/** Build the i18next `resources` option object. */
export function i18nResources() {
  return resources;
}
