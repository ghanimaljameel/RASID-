import { Module } from "@nestjs/common";
import { ProjectsModule } from "../projects/projects.module";
import { FilesModule } from "../files/files.module";
import { DocumentsController } from "./documents.controller";
import { DocumentsService } from "./documents.service";
import { ApprovalService } from "./approval.service";

@Module({
  imports: [ProjectsModule, FilesModule],
  controllers: [DocumentsController],
  providers: [DocumentsService, ApprovalService],
})
export class DocumentsModule {}
