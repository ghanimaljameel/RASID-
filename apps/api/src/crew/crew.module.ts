import { Module } from "@nestjs/common";
import { ProjectsModule } from "../projects/projects.module";
import { CrewController } from "./crew.controller";
import { CrewService } from "./crew.service";

@Module({
  imports: [ProjectsModule],
  controllers: [CrewController],
  providers: [CrewService],
})
export class CrewModule {}
