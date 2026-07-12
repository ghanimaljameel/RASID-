import { Module } from "@nestjs/common";
import { ProjectsModule } from "../projects/projects.module";
import { AttendanceModule } from "../attendance/attendance.module";
import { ObservationsModule } from "../observations/observations.module";
import { PermitsController } from "./permits.controller";
import { PermitsService } from "./permits.service";

@Module({
  imports: [ProjectsModule, AttendanceModule, ObservationsModule],
  controllers: [PermitsController],
  providers: [PermitsService],
})
export class PermitsModule {}
