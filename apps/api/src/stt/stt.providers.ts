import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { SttProvider, Transcription } from "./stt.types";

/** Default when no STT service is configured — audio stays the record. */
@Injectable()
export class NullSttProvider implements SttProvider {
  async transcribe(): Promise<null> {
    return null;
  }
}

/**
 * Generic commercial-API adapter (spec §12): POSTs the audio's (pre-signed)
 * URL to `STT_API_URL` with `STT_API_KEY` and expects `{text, confidence,
 * lang?}` back. Any provider matching that envelope plugs in via env alone.
 */
@Injectable()
export class HttpSttProvider implements SttProvider {
  private readonly logger = new Logger(HttpSttProvider.name);

  constructor(private readonly config: ConfigService) {}

  async transcribe(audioUrl: string, langHint?: string): Promise<Transcription | null> {
    const url = this.config.get<string>("STT_API_URL");
    if (!url) return null;
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(this.config.get<string>("STT_API_KEY")
            ? { Authorization: `Bearer ${this.config.get<string>("STT_API_KEY")}` }
            : {}),
        },
        body: JSON.stringify({ audioUrl, langHint }),
      });
      if (!res.ok) return null;
      const json = (await res.json()) as Partial<Transcription>;
      if (typeof json.text !== "string" || json.text.length === 0) return null;
      return { text: json.text, confidence: json.confidence ?? 0, lang: json.lang };
    } catch (err) {
      this.logger.warn(`STT call failed: ${String(err)}`);
      return null;
    }
  }
}
