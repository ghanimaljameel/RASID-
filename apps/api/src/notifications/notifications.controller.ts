import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from "@nestjs/swagger";
import { IsString, MinLength } from "class-validator";
import { NotificationsService } from "./notifications.service";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthUser } from "../common/auth-user";

class RegisterFcmDto {
  @IsString() @MinLength(8) token!: string;
}

@ApiTags("notifications")
@ApiBearerAuth()
@Controller("notifications")
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  @ApiQuery({ name: "unread", required: false, type: Boolean })
  @ApiOperation({ summary: "My notifications (newest first)" })
  list(@CurrentUser() actor: AuthUser, @Query("unread") unread?: string) {
    return this.notifications.list(actor.userId, unread === "true");
  }

  @Post(":id/read")
  @HttpCode(200)
  @ApiOperation({ summary: "Mark one notification read" })
  markRead(@CurrentUser() actor: AuthUser, @Param("id") id: string) {
    return this.notifications.markRead(actor.userId, id);
  }

  @Post("read-all")
  @HttpCode(200)
  @ApiOperation({ summary: "Mark all my notifications read" })
  async markAllRead(@CurrentUser() actor: AuthUser) {
    return { updated: await this.notifications.markAllRead(actor.userId) };
  }

  @Post("fcm-token")
  @HttpCode(204)
  @ApiOperation({ summary: "Register this device's FCM token" })
  async registerToken(@CurrentUser() actor: AuthUser, @Body() dto: RegisterFcmDto) {
    await this.notifications.registerFcmToken(actor.userId, dto.token);
  }
}
