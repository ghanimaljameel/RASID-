import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ProjectsModule } from "../projects/projects.module";
import { FilesModule } from "../files/files.module";
import { VoiceNotesController } from "./voice-notes.controller";
import { VoiceNotesService } from "./voice-notes.service";
import { HttpSttProvider, NullSttProvider } from "../stt/stt.providers";
import { STT_PROVIDER } from "../stt/stt.types";

@Module({
  imports: [ProjectsModule, FilesModule],
  controllers: [VoiceNotesController],
  providers: [
    VoiceNotesService,
    NullSttProvider,
    HttpSttProvider,
    {
      // Commercial STT when STT_API_URL is configured; Null otherwise (§12).
      provide: STT_PROVIDER,
      inject: [ConfigService, HttpSttProvider, NullSttProvider],
      useFactory: (config: ConfigService, http: HttpSttProvider, nul: NullSttProvider) =>
        config.get<string>("STT_API_URL") ? http : nul,
    },
  ],
})
export class VoiceNotesModule {}
