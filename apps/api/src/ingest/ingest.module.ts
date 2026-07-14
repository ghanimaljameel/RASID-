import { Module } from "@nestjs/common";
import { ProjectsModule } from "../projects/projects.module";
import { IngestController } from "./ingest.controller";

@Module({
  imports: [ProjectsModule],
  controllers: [IngestController],
})
export class IngestModule {}
