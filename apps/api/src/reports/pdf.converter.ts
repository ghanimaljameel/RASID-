import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { Injectable, Logger } from "@nestjs/common";
import { chromium } from "playwright-core";

export interface PdfConverter {
  htmlToPdf(html: string): Promise<Buffer>;
}

export const PDF_CONVERTER = Symbol("PDF_CONVERTER");

/**
 * Renders a print-ready HTML report to PDF with headless Chromium (spec §8.5 —
 * the "puppeteer" option). The docx is produced separately by the `docx`
 * builder; both derive from the same computed ReportModel and theme.
 *
 * LibreOffice (`soffice --convert-to pdf`) is a valid alternative for a
 * docx-faithful PDF; swap the PDF_CONVERTER binding to use it where a headless
 * browser isn't available.
 */
@Injectable()
export class ChromiumPdfConverter implements PdfConverter {
  private readonly logger = new Logger(ChromiumPdfConverter.name);

  async htmlToPdf(html: string): Promise<Buffer> {
    const executablePath = this.resolveChromium();
    const browser = await chromium.launch({
      executablePath,
      args: ["--no-sandbox"],
    });
    try {
      const page = await browser.newPage();
      await page.setContent(html, { waitUntil: "networkidle" });
      const pdf = await page.pdf({ format: "A4", printBackground: true });
      return Buffer.from(pdf);
    } finally {
      await browser.close();
    }
  }

  /** Locate a Chromium binary: env override → Playwright browsers dir → default. */
  private resolveChromium(): string | undefined {
    const env = process.env.CHROMIUM_EXECUTABLE_PATH;
    if (env && existsSync(env)) return env;

    const base = process.env.PLAYWRIGHT_BROWSERS_PATH ?? "/opt/pw-browsers";
    try {
      const dir = readdirSync(base).find((d) => d.startsWith("chromium"));
      if (dir) {
        for (const candidate of [
          join(base, dir, "chrome-linux", "chrome"),
          join(base, dir, "chrome-linux", "headless_shell"),
        ]) {
          if (existsSync(candidate)) return candidate;
        }
      }
    } catch (err) {
      this.logger.warn(`Could not scan ${base}: ${String(err)}`);
    }
    return undefined; // let Playwright use its default resolution
  }
}
