import { Module } from "@nestjs/common";
import { ProjectsModule } from "../projects/projects.module";
import { BoqController } from "./boq.controller";
import { BoqService } from "./boq.service";

/** i-BoQ: acquisition, edition and retrieval of bill-of-quantities data. */
@Module({
  imports: [ProjectsModule],
  controllers: [BoqController],
  providers: [BoqService],
})
export class BoqModule {}
