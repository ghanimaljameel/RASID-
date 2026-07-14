import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { SttStatus, VoiceNoteOwnerType, type VoiceNote } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { ProjectsService } from "../projects/projects.service";
import { FilesService } from "../files/files.service";
import { STT_PROVIDER, type SttProvider } from "../stt/stt.types";
import type { AuthUser } from "../common/auth-user";

export interface CreateVoiceNoteInput {
  ownerType: VoiceNoteOwnerType;
  ownerId: string;
  durationSec: number;
  langHint?: string;
  file: { key: string; mime: string; sizeBytes: number };
}

@Injectable()
export class VoiceNotesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projects: ProjectsService,
    private readonly files: FilesService,
    @Inject(STT_PROVIDER) private readonly stt: SttProvider,
  ) {}

  /**
   * Register an uploaded audio file as a voice note (spec §7): the audio is
   * the record; a transcript is convenience. Transcription runs immediately;
   * FAILED leaves the audio attached and playable.
   */
  async create(actor: AuthUser, input: CreateVoiceNoteInput): Promise<VoiceNote> {
    await this.assertOwnerAccess(actor, input.ownerType, input.ownerId);
    const file = await this.files.register(actor, input.file);
    const note = await this.prisma.db.voiceNote.create({
      data: {
        ownerType: input.ownerType,
        ownerId: input.ownerId,
        fileId: file.id,
        durationSec: input.durationSec,
        sttStatus: SttStatus.PENDING,
      },
    });
    return this.transcribe(actor, note.id, input.langHint);
  }

  /** §6 `POST /stt/transcribe` — (re-)run the STT adapter for a voice note. */
  async transcribe(actor: AuthUser, voiceNoteId: string, langHint?: string): Promise<VoiceNote> {
    const note = await this.load(actor, voiceNoteId);
    const file = await this.prisma.db.file.findUnique({ where: { id: note.fileId } });
    if (!file) throw new NotFoundException("Audio file not found");

    const audioUrl = await this.files.downloadUrl(file.key);
    const result = await this.stt.transcribe(audioUrl, langHint ?? "ar");

    return this.prisma.db.voiceNote.update({
      where: { id: note.id },
      data: result
        ? {
            transcript: result.text,
            transcriptLang: result.lang ?? langHint ?? "ar",
            sttStatus: SttStatus.DONE,
          }
        : { sttStatus: SttStatus.FAILED },
    });
  }

  async get(actor: AuthUser, id: string) {
    const note = await this.load(actor, id);
    const file = await this.prisma.db.file.findUnique({ where: { id: note.fileId } });
    return {
      ...note,
      audioUrl: file ? await this.files.downloadUrl(file.key) : null,
    };
  }

  // ---- helpers ----

  private async load(actor: AuthUser, id: string): Promise<VoiceNote> {
    const note = await this.prisma.db.voiceNote.findUnique({ where: { id } });
    if (!note) throw new NotFoundException("Voice note not found");
    await this.assertOwnerAccess(actor, note.ownerType, note.ownerId);
    return note;
  }

  /** Tenant check via the owning entity's project. */
  private async assertOwnerAccess(
    actor: AuthUser,
    ownerType: VoiceNoteOwnerType,
    ownerId: string,
  ): Promise<void> {
    const owner =
      ownerType === VoiceNoteOwnerType.DAILY_LOG
        ? await this.prisma.db.dailyLog.findUnique({ where: { id: ownerId }, select: { projectId: true } })
        : ownerType === VoiceNoteOwnerType.OBSERVATION
          ? await this.prisma.db.observation.findUnique({ where: { id: ownerId }, select: { projectId: true } })
          : await this.prisma.db.task.findUnique({ where: { id: ownerId }, select: { projectId: true } });
    if (!owner) throw new BadRequestException(`No ${ownerType} with id ${ownerId}`);
    await this.projects.assertAccess(actor, owner.projectId);
  }
}
