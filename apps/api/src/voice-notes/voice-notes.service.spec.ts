import { Role, SttStatus, VoiceNoteOwnerType } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { VoiceNotesService } from "./voice-notes.service";
import type { PrismaService } from "../prisma/prisma.service";
import type { ProjectsService } from "../projects/projects.service";
import type { FilesService } from "../files/files.service";
import type { SttProvider } from "../stt/stt.types";
import type { AuthUser } from "../common/auth-user";

const foreman: AuthUser = { userId: "f1", orgId: "orgA", role: Role.FOREMAN };

function setup(stt: SttProvider) {
  const note = {
    id: "vn1",
    ownerType: VoiceNoteOwnerType.OBSERVATION,
    ownerId: "obs1",
    fileId: "file1",
    sttStatus: SttStatus.PENDING,
  };
  const prisma = {
    db: {
      voiceNote: {
        create: vi.fn().mockResolvedValue(note),
        findUnique: vi.fn().mockResolvedValue(note),
        update: vi.fn().mockImplementation((a: { data: object }) => ({ ...note, ...a.data })),
      },
      file: { findUnique: vi.fn().mockResolvedValue({ id: "file1", key: "k" }) },
      observation: { findUnique: vi.fn().mockResolvedValue({ projectId: "p1" }) },
      dailyLog: { findUnique: vi.fn() },
      task: { findUnique: vi.fn() },
    },
  } as unknown as PrismaService;
  const projects = { assertAccess: vi.fn().mockResolvedValue({ orgId: "orgA" }) } as unknown as ProjectsService;
  const files = {
    register: vi.fn().mockResolvedValue({ id: "file1", key: "k" }),
    downloadUrl: vi.fn().mockResolvedValue("https://signed/audio"),
  } as unknown as FilesService;
  return new VoiceNotesService(prisma, projects, files, stt);
}

const input = {
  ownerType: VoiceNoteOwnerType.OBSERVATION,
  ownerId: "obs1",
  durationSec: 14,
  file: { key: "k", mime: "audio/m4a", sizeBytes: 1000 },
};

describe("VoiceNotesService (§12 STT socket)", () => {
  it("stores the transcript when the provider succeeds", async () => {
    const svc = setup({
      transcribe: vi.fn().mockResolvedValue({ text: "لا يوجد حزام أمان", confidence: 0.9, lang: "ar" }),
    });
    const res = await svc.create(foreman, input);
    expect(res.sttStatus).toBe(SttStatus.DONE);
    expect(res.transcript).toBe("لا يوجد حزام أمان");
  });

  it("marks FAILED but keeps the audio when the provider returns null", async () => {
    const svc = setup({ transcribe: vi.fn().mockResolvedValue(null) });
    const res = await svc.create(foreman, input);
    expect(res.sttStatus).toBe(SttStatus.FAILED);
    expect(res.fileId).toBe("file1"); // audio remains the record (spec §7)
  });
});
