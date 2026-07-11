import type { Metadata } from "next";
import { DEFAULT_LOCALE, dir } from "@rasid/i18n";
import "./globals.css";

export const metadata: Metadata = {
  title: "RASID Owner — راصد",
  description: "Owner dashboard for RASID construction intelligence",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // M0 boots in the default locale; a locale switcher lands in M9 (spec §8).
  const locale = DEFAULT_LOCALE;
  return (
    <html lang={locale} dir={dir(locale)}>
      <body>{children}</body>
    </html>
  );
}
