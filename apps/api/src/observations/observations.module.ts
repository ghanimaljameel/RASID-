import { Module } from "@nestjs/common";
import { ProjectsModule } from "../projects/projects.module";
import { ObservationsController } from "./observations.controller";
import { ObservationsService } from "./observations.service";

@Module({
  imports: [ProjectsModule],
  controllers: [ObservationsController],
  providers: [ObservationsService],
  exports: [ObservationsService], // permits raises auto-observations
})
export class ObservationsModule {}
