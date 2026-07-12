import { Global, Module } from "@nestjs/common";
import { NotificationsService } from "./notifications.service";
import { SafetyGateway } from "../realtime/safety.gateway";

@Global()
@Module({
  providers: [NotificationsService, SafetyGateway],
  exports: [NotificationsService, SafetyGateway],
})
export class NotificationsModule {}
