import { Module } from "@nestjs/common";
import { ProjectsModule } from "../projects/projects.module";
import { ZonesController } from "./zones.controller";
import { ZonesService } from "./zones.service";

@Module({
  imports: [ProjectsModule],
  controllers: [ZonesController],
  providers: [ZonesService],
})
export class ZonesModule {}
