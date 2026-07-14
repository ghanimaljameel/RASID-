import { Body, Controller, HttpCode, Post } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { WearableEventType } from "@prisma/client";
import {
  IsEnum,
  IsISO8601,
  IsNumber,
  IsOptional,
  IsString,
} from "class-validator";
import { PrismaService } from "../prisma/prisma.service";
import { ProjectsService } from "../projects/projects.service";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthUser } from "../common/auth-user";

/**
 * Phase 2 ingestion contract (spec §12): accept the defined wearable payload
 * and store it raw — no processing yet. `projectId` routes the event to a
 * tenant; device→project mapping arrives with the hardware phase.
 */
class WearableEventDto {
  @IsString() projectId!: string;
  @IsString() deviceId!: string;
  @IsISO8601() ts!: string;
  @IsOptional() @IsString() zoneHint?: string;
  @IsOptional() @IsNumber() lat?: number;
  @IsOptional() @IsNumber() lng?: number;
  @IsEnum(WearableEventType) event!: WearableEventType;
}

@ApiTags("ingest")
@ApiBearerAuth()
@Controller("ingest")
export class IngestController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projects: ProjectsService,
  ) {}

  @Post("wearables")
  @HttpCode(202)
  @ApiOperation({ summary: "Store a raw wearable event (Phase 2 contract, §12)" })
  async ingest(@CurrentUser() actor: AuthUser, @Body() dto: WearableEventDto) {
    await this.projects.assertAccess(actor, dto.projectId);
    const row = await this.prisma.db.wearableEvent.create({
      data: {
        projectId: dto.projectId,
        deviceId: dto.deviceId,
        ts: new Date(dto.ts),
        zoneHint: dto.zoneHint,
        lat: dto.lat,
        lng: dto.lng,
        event: dto.event,
        raw: { ...dto },
      },
    });
    return { id: row.id, stored: true };
  }
}
