import { Module } from "@nestjs/common";
import { ProjectsModule } from "../projects/projects.module";
import { FilesModule } from "../files/files.module";
import { ProgressController } from "./progress.controller";
import { ProgressService } from "./progress.service";

@Module({
  imports: [ProjectsModule, FilesModule],
  controllers: [ProgressController],
  providers: [ProgressService],
})
export class ProgressModule {}
