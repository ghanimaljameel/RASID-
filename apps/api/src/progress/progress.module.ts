import { Module } from "@nestjs/common";
import { ProjectsModule } from "../projects/projects.module";
import { FilesModule } from "../files/files.module";
import { ProgressController } from "./progress.controller";
import { ProgressService } from "./progress.service";
import { ManualProgressVerifier, PROGRESS_VERIFIER } from "./progress-verifier";

@Module({
  imports: [ProjectsModule, FilesModule],
  controllers: [ProgressController],
  providers: [
    ProgressService,
    ManualProgressVerifier,
    { provide: PROGRESS_VERIFIER, useExisting: ManualProgressVerifier },
  ],
})
export class ProgressModule {}
