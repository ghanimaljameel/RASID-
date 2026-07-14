import { Module } from "@nestjs/common";
import { ProjectsModule } from "../projects/projects.module";
import { FilesModule } from "../files/files.module";
import { ReportsController } from "./reports.controller";
import { ReportsService } from "./reports.service";
import { ReportBuilder } from "./report.builder";
import { ChromiumPdfConverter, PDF_CONVERTER } from "./pdf.converter";

@Module({
  imports: [ProjectsModule, FilesModule],
  controllers: [ReportsController],
  providers: [
    ReportsService,
    ReportBuilder,
    ChromiumPdfConverter,
    { provide: PDF_CONVERTER, useExisting: ChromiumPdfConverter },
  ],
})
export class ReportsModule {}
