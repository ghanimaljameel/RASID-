import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

export interface PushMessage {
  token: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

/**
 * Pluggable push delivery (spec §2 — FCM). The default binding is chosen at
 * runtime: FCM when FCM_SERVER_KEY is configured, otherwise a log provider so
 * flows (and tests) can verify delivery without Firebase credentials.
 */
export interface PushProvider {
  send(msg: PushMessage): Promise<boolean>;
}

export const PUSH_PROVIDER = Symbol("PUSH_PROVIDER");

/** FCM legacy HTTP adapter — enough for Phase 1; swap for HTTP v1 with OAuth later. */
@Injectable()
export class FcmPushProvider implements PushProvider {
  private readonly logger = new Logger(FcmPushProvider.name);

  constructor(private readonly config: ConfigService) {}

  async send(msg: PushMessage): Promise<boolean> {
    const key = this.config.get<string>("FCM_SERVER_KEY");
    if (!key) return false;
    try {
      const res = await fetch("https://fcm.googleapis.com/fcm/send", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `key=${key}`,
        },
        body: JSON.stringify({
          to: msg.token,
          notification: { title: msg.title, body: msg.body },
          data: msg.data ?? {},
        }),
      });
      return res.ok;
    } catch (err) {
      this.logger.warn(`FCM send failed: ${String(err)}`);
      return false;
    }
  }
}

/** Records sends in memory and logs them — used when no FCM key is set, and in tests. */
@Injectable()
export class LogPushProvider implements PushProvider {
  private readonly logger = new Logger(LogPushProvider.name);
  readonly sent: PushMessage[] = [];

  async send(msg: PushMessage): Promise<boolean> {
    this.sent.push(msg);
    this.logger.log(`push → ${msg.token.slice(0, 12)}…: ${msg.title}`);
    return true;
  }
}
