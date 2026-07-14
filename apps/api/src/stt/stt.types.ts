export interface Transcription {
  text: string;
  confidence: number;
  lang?: string;
}

/**
 * Pluggable speech-to-text (spec §12): `transcribe(file, langHint) → {text,
 * confidence}`. The Iraqi-dialect fine-tune or a commercial Arabic STT API
 * plugs in behind this interface without touching voice-note logic.
 * Returning null means "no transcript" — the audio itself remains the record
 * (spec §7); the voice note is marked FAILED and stays playable.
 */
export interface SttProvider {
  transcribe(audioUrl: string, langHint?: string): Promise<Transcription | null>;
}

export const STT_PROVIDER = Symbol("STT_PROVIDER");
