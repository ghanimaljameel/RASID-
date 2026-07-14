import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import nodemailer, { type Transporter } from "nodemailer";

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
}

/**
 * Email adapter (spec §2 — nodemailer). SMTP when SMTP_URL is configured;
 * otherwise nodemailer's JSON transport (messages logged, nothing sent) so
 * dev/test environments need no mail server.
 */
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly transporter: Transporter;
  private readonly from: string;

  constructor(config: ConfigService) {
    const smtpUrl = config.get<string>("SMTP_URL");
    this.from = config.get<string>("MAIL_FROM") ?? "rasid@raqib.iq";
    this.transporter = smtpUrl
      ? nodemailer.createTransport(smtpUrl)
      : nodemailer.createTransport({ jsonTransport: true });
  }

  async send(msg: EmailMessage): Promise<boolean> {
    try {
      await this.transporter.sendMail({
        from: this.from,
        to: msg.to,
        subject: msg.subject,
        text: msg.text,
      });
      return true;
    } catch (err) {
      this.logger.warn(`email send failed: ${String(err)}`);
      return false;
    }
  }
}
