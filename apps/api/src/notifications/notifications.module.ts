import { Global, Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { NotificationsService } from "./notifications.service";
import { NotificationsController } from "./notifications.controller";
import { SafetyGateway } from "../realtime/safety.gateway";
import { EmailService } from "./email.provider";
import {
  FcmPushProvider,
  LogPushProvider,
  PUSH_PROVIDER,
} from "./push.provider";

@Global()
@Module({
  controllers: [NotificationsController],
  providers: [
    NotificationsService,
    SafetyGateway,
    EmailService,
    FcmPushProvider,
    LogPushProvider,
    {
      // FCM when a server key is configured; otherwise the log provider so
      // push flows remain testable without Firebase credentials.
      provide: PUSH_PROVIDER,
      inject: [ConfigService, FcmPushProvider, LogPushProvider],
      useFactory: (
        config: ConfigService,
        fcm: FcmPushProvider,
        log: LogPushProvider,
      ) => (config.get<string>("FCM_SERVER_KEY") ? fcm : log),
    },
  ],
  exports: [NotificationsService, SafetyGateway, EmailService],
})
export class NotificationsModule {}
