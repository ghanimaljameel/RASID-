import { Body, Controller, Get, HttpCode, Param, Post } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { VoiceNoteOwnerType } from "@prisma/client";
import { Type } from "class-transformer";
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from "class-validator";
import { VoiceNotesService } from "./voice-notes.service";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthUser } from "../common/auth-user";

class AudioRefDto {
  @IsString() key!: string;
  @IsString() mime!: string;
  @IsInt() @Min(1) sizeBytes!: number;
}
class CreateVoiceNoteDto {
  @IsEnum(VoiceNoteOwnerType) ownerType!: VoiceNoteOwnerType;
  @IsString() ownerId!: string;
  @IsInt() @Min(1) durationSec!: number;
  @IsOptional() @IsString() langHint?: string;
  @ValidateNested() @Type(() => AudioRefDto) file!: AudioRefDto;
}
class TranscribeDto {
  @IsString() voiceNoteId!: string;
  @IsOptional() @IsString() langHint?: string;
}

@ApiTags("voice-notes")
@ApiBearerAuth()
@Controller()
export class VoiceNotesController {
  constructor(private readonly voiceNotes: VoiceNotesService) {}

  @Post("voice-notes")
  @ApiOperation({ summary: "Attach an uploaded voice note (auto-transcribes)" })
  create(@CurrentUser() actor: AuthUser, @Body() dto: CreateVoiceNoteDto) {
    return this.voiceNotes.create(actor, dto);
  }

  @Post("stt/transcribe")
  @HttpCode(200)
  @ApiOperation({ summary: "(Re-)transcribe a voice note via the STT adapter (§12)" })
  transcribe(@CurrentUser() actor: AuthUser, @Body() dto: TranscribeDto) {
    return this.voiceNotes.transcribe(actor, dto.voiceNoteId, dto.langHint);
  }

  @Get("voice-notes/:id")
  @ApiOperation({ summary: "Get a voice note with a playable audio URL" })
  get(@CurrentUser() actor: AuthUser, @Param("id") id: string) {
    return this.voiceNotes.get(actor, id);
  }
}
