import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from "@nestjs/swagger";
import { DailyLogStatus, Role } from "@prisma/client";
import { DailyLogsService } from "./daily-logs.service";
import {
  AttachPhotoDto,
  CreateDailyLogDto,
  ReturnLogDto,
  UpdateDailyLogDto,
} from "./dto/daily-log.dto";
import { Roles } from "../common/decorators/roles.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthUser } from "../common/auth-user";

const AUTHORS = [
  Role.FOREMAN,
  Role.SITE_ENGINEER,
  Role.PROJECT_MANAGER,
  Role.ORG_ADMIN,
];
const APPROVERS = [Role.SITE_ENGINEER, Role.PROJECT_MANAGER, Role.ORG_ADMIN];

@ApiTags("daily-logs")
@ApiBearerAuth()
@Controller()
export class DailyLogsController {
  constructor(private readonly logs: DailyLogsService) {}

  @Post("projects/:projectId/daily-logs")
  @Roles(...AUTHORS)
  @ApiOperation({ summary: "Create a daily-log draft" })
  create(
    @CurrentUser() actor: AuthUser,
    @Param("projectId") projectId: string,
    @Body() dto: CreateDailyLogDto,
  ) {
    return this.logs.create(actor, projectId, dto);
  }

  @Get("projects/:projectId/daily-logs")
  @ApiQuery({ name: "status", enum: DailyLogStatus, required: false })
  @ApiQuery({ name: "zoneId", required: false })
  @ApiQuery({ name: "from", required: false })
  @ApiQuery({ name: "to", required: false })
  @ApiOperation({ summary: "List daily logs for a project" })
  list(
    @CurrentUser() actor: AuthUser,
    @Param("projectId") projectId: string,
    @Query("status") status?: DailyLogStatus,
    @Query("zoneId") zoneId?: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    return this.logs.list(actor, projectId, { status, zoneId, from, to });
  }

  @Get("daily-logs/:id")
  @ApiOperation({ summary: "Get a daily log with photos" })
  get(@CurrentUser() actor: AuthUser, @Param("id") id: string) {
    return this.logs.get(actor, id);
  }

  @Patch("daily-logs/:id")
  @Roles(...AUTHORS)
  @ApiOperation({ summary: "Edit a draft/returned log" })
  update(
    @CurrentUser() actor: AuthUser,
    @Param("id") id: string,
    @Body() dto: UpdateDailyLogDto,
  ) {
    return this.logs.update(actor, id, dto);
  }

  @Post("daily-logs/:id/photos")
  @Roles(...AUTHORS)
  @HttpCode(201)
  @ApiOperation({ summary: "Attach an uploaded photo (geotag + takenAt)" })
  attach(
    @CurrentUser() actor: AuthUser,
    @Param("id") id: string,
    @Body() dto: AttachPhotoDto,
  ) {
    return this.logs.attachPhoto(actor, id, dto);
  }

  @Post("daily-logs/:id/submit")
  @Roles(...AUTHORS)
  @HttpCode(200)
  @ApiOperation({ summary: "Submit a log for approval" })
  submit(@CurrentUser() actor: AuthUser, @Param("id") id: string) {
    return this.logs.submit(actor, id);
  }

  @Post("daily-logs/:id/approve")
  @Roles(...APPROVERS)
  @HttpCode(200)
  @ApiOperation({ summary: "Approve a submitted log" })
  approve(@CurrentUser() actor: AuthUser, @Param("id") id: string) {
    return this.logs.approve(actor, id);
  }

  @Post("daily-logs/:id/return")
  @Roles(...APPROVERS)
  @HttpCode(200)
  @ApiOperation({ summary: "Return a submitted log with a reason" })
  return(
    @CurrentUser() actor: AuthUser,
    @Param("id") id: string,
    @Body() dto: ReturnLogDto,
  ) {
    return this.logs.returnToForeman(actor, id, dto.reason);
  }
}
