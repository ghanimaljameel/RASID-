import { Module } from "@nestjs/common";
import { ProjectsModule } from "../projects/projects.module";
import { AttendanceController } from "./attendance.controller";
import { AttendanceService } from "./attendance.service";

@Module({
  imports: [ProjectsModule],
  controllers: [AttendanceController],
  providers: [AttendanceService],
  exports: [AttendanceService], // permits fire-watch rule
})
export class AttendanceModule {}
