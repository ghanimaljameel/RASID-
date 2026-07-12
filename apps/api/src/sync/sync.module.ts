import { Module } from "@nestjs/common";
import { TasksModule } from "../tasks/tasks.module";
import { DailyLogsModule } from "../daily-logs/daily-logs.module";
import { SosModule } from "../sos/sos.module";
import { ObservationsModule } from "../observations/observations.module";
import { SyncController } from "./sync.controller";
import { SyncService } from "./sync.service";

@Module({
  imports: [TasksModule, DailyLogsModule, SosModule, ObservationsModule],
  controllers: [SyncController],
  providers: [SyncService],
})
export class SyncModule {}
