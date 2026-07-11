import type { Metadata } from "next";
import { DEFAULT_LOCALE, dir } from "@rasid/i18n";
import "./globals.css";

export const metadata: Metadata = {
  title: "RASID Admin — راصد",
  description: "Internal admin panel for RASID (Raqib staff)",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = DEFAULT_LOCALE;
  return (
    <html lang={locale} dir={dir(locale)}>
      <body>{children}</body>
    </html>
  );
}
