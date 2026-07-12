import { Module } from "@nestjs/common";
import { TasksModule } from "../tasks/tasks.module";
import { DailyLogsModule } from "../daily-logs/daily-logs.module";
import { SyncController } from "./sync.controller";
import { SyncService } from "./sync.service";

@Module({
  imports: [TasksModule, DailyLogsModule],
  controllers: [SyncController],
  providers: [SyncService],
})
export class SyncModule {}
