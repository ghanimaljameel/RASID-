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
import { InspectionStatus, NcrStatus, Role, Severity } from "@prisma/client";
import {
  IsEnum,
  IsISO8601,
  IsObject,
  IsOptional,
  IsString,
  MinLength,
} from "class-validator";
import { QualityService } from "./quality.service";
import { Roles } from "../common/decorators/roles.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthUser } from "../common/auth-user";

class CreateInspectionDto {
  @IsString() zoneId!: string;
  @IsString() @MinLength(2) title!: string;
  @IsOptional() @IsString() itpRef?: string;
  @IsISO8601() scheduledFor!: string;
}
class PassDto {
  @IsOptional() @IsObject() result?: Record<string, unknown>;
}
class FailDto {
  @IsString() @MinLength(2) description!: string;
  @IsOptional() @IsEnum(Severity) severity?: Severity;
  @IsOptional() @IsObject() result?: Record<string, unknown>;
}

const QUALITY = [Role.SITE_ENGINEER, Role.PROJECT_MANAGER, Role.ORG_ADMIN];

@ApiTags("quality")
@ApiBearerAuth()
@Controller()
export class QualityController {
  constructor(private readonly quality: QualityService) {}

  @Post("projects/:projectId/inspections")
  @Roles(...QUALITY)
  @ApiOperation({ summary: "Schedule an inspection" })
  createInspection(
    @CurrentUser() actor: AuthUser,
    @Param("projectId") projectId: string,
    @Body() dto: CreateInspectionDto,
  ) {
    return this.quality.createInspection(actor, projectId, dto);
  }

  @Get("projects/:projectId/inspections")
  @ApiQuery({ name: "status", enum: InspectionStatus, required: false })
  @ApiOperation({ summary: "List inspections" })
  listInspections(
    @CurrentUser() actor: AuthUser,
    @Param("projectId") projectId: string,
    @Query("status") status?: InspectionStatus,
  ) {
    return this.quality.listInspections(actor, projectId, status);
  }

  @Post("inspections/:id/pass")
  @Roles(...QUALITY)
  @HttpCode(200)
  @ApiOperation({ summary: "Pass an inspection" })
  pass(@CurrentUser() actor: AuthUser, @Param("id") id: string, @Body() dto: PassDto) {
    return this.quality.pass(actor, id, dto.result);
  }

  @Post("inspections/:id/fail")
  @Roles(...QUALITY)
  @HttpCode(200)
  @ApiOperation({ summary: "Fail an inspection (auto-raises an NCR)" })
  fail(@CurrentUser() actor: AuthUser, @Param("id") id: string, @Body() dto: FailDto) {
    return this.quality.fail(actor, id, dto);
  }

  @Get("projects/:projectId/ncrs")
  @ApiQuery({ name: "status", enum: NcrStatus, required: false })
  @ApiOperation({ summary: "List NCRs" })
  listNcrs(
    @CurrentUser() actor: AuthUser,
    @Param("projectId") projectId: string,
    @Query("status") status?: NcrStatus,
  ) {
    return this.quality.listNcrs(actor, projectId, status);
  }

  @Post("ncrs/:id/close")
  @Roles(...QUALITY)
  @HttpCode(200)
  @ApiOperation({ summary: "Close an NCR" })
  closeNcr(@CurrentUser() actor: AuthUser, @Param("id") id: string) {
    return this.quality.closeNcr(actor, id);
  }
}
