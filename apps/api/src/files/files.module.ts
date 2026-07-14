import { Module } from "@nestjs/common";
import { FilesController } from "./files.controller";
import { FilesService } from "./files.service";

@Module({
  controllers: [FilesController],
  providers: [FilesService],
  exports: [FilesService], // daily-logs (and later observations/docs) attach files
})
export class FilesModule {}
