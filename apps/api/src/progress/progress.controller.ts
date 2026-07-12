import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from "@nestjs/swagger";
import { Role } from "@prisma/client";
import { ProgressService } from "./progress.service";
import { CreateProgressDto } from "./dto/progress.dto";
import { Roles } from "../common/decorators/roles.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthUser } from "../common/auth-user";

function ym(): string {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

@ApiTags("progress")
@ApiBearerAuth()
@Controller("projects/:projectId")
export class ProgressController {
  constructor(private readonly progress: ProgressService) {}

  @Post("progress")
  @Roles(Role.SITE_ENGINEER, Role.PROJECT_MANAGER, Role.ORG_ADMIN)
  @ApiOperation({ summary: "Record a manual progress entry (with evidence)" })
  create(
    @CurrentUser() actor: AuthUser,
    @Param("projectId") projectId: string,
    @Body() dto: CreateProgressDto,
  ) {
    return this.progress.create(actor, projectId, dto);
  }

  @Get("progress-timeline")
  @ApiOperation({ summary: "Per-zone planned vs verified series" })
  timeline(@CurrentUser() actor: AuthUser, @Param("projectId") projectId: string) {
    return this.progress.timeline(actor, projectId);
  }

  @Get("earned-value")
  @ApiQuery({ name: "period", required: false, example: "2026-06" })
  @ApiOperation({ summary: "Earned-value by zone (hours, verified vs plan, LEI)" })
  earnedValue(
    @CurrentUser() actor: AuthUser,
    @Param("projectId") projectId: string,
    @Query("period") period?: string,
  ) {
    return this.progress.earnedValue(actor, projectId, period ?? ym());
  }
}
