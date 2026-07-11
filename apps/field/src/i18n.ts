import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { DEFAULT_LOCALE, resources } from "@rasid/i18n";

// Arabic-first, RTL. Locale switching (EN toggle) lands with settings in M9.
void i18n.use(initReactI18next).init({
  resources,
  lng: DEFAULT_LOCALE,
  fallbackLng: "ar",
  interpolation: { escapeValue: false },
});

export default i18n;
