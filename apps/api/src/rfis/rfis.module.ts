import { Module } from "@nestjs/common";
import { ProjectsModule } from "../projects/projects.module";
import { RfisController } from "./rfis.controller";
import { RfisService } from "./rfis.service";

@Module({
  imports: [ProjectsModule],
  controllers: [RfisController],
  providers: [RfisService],
})
export class RfisModule {}
