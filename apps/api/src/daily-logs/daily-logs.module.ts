import { Module } from "@nestjs/common";
import { ProjectsModule } from "../projects/projects.module";
import { FilesModule } from "../files/files.module";
import { WeatherModule } from "../weather/weather.module";
import { DailyLogsController } from "./daily-logs.controller";
import { DailyLogsService } from "./daily-logs.service";

@Module({
  imports: [ProjectsModule, FilesModule, WeatherModule],
  controllers: [DailyLogsController],
  providers: [DailyLogsService],
  exports: [DailyLogsService],
})
export class DailyLogsModule {}
