import { Module } from "@nestjs/common";
import { ProjectsModule } from "../projects/projects.module";
import { SosController } from "./sos.controller";
import { SosService } from "./sos.service";

@Module({
  imports: [ProjectsModule],
  controllers: [SosController],
  providers: [SosService],
  exports: [SosService], // sync raises offline SOS
})
export class SosModule {}
