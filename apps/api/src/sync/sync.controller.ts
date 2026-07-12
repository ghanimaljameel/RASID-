import { Body, Controller, HttpCode, Post } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { SyncService } from "./sync.service";
import { SyncPullDto, SyncPushDto } from "./dto/sync.dto";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthUser } from "../common/auth-user";

@ApiTags("sync")
@ApiBearerAuth()
@Controller("sync")
export class SyncController {
  constructor(private readonly sync: SyncService) {}

  @Post("push")
  @HttpCode(200)
  @ApiOperation({ summary: "Apply a batch of offline outbox ops (idempotent)" })
  push(@CurrentUser() actor: AuthUser, @Body() dto: SyncPushDto) {
    return this.sync.push(actor, dto.ops);
  }

  @Post("pull")
  @HttpCode(200)
  @ApiOperation({ summary: "Pull scoped server changes since a cursor" })
  pull(@CurrentUser() actor: AuthUser, @Body() dto: SyncPullDto) {
    return this.sync.pull(actor, dto.deviceId, dto.since);
  }
}
