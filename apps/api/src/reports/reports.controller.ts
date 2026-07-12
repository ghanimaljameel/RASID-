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
import { Role } from "@prisma/client";
import { IsArray, IsOptional, IsString } from "class-validator";
import { ReportsService } from "./reports.service";
import { Roles } from "../common/decorators/roles.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthUser } from "../common/auth-user";

class GenerateReportDto {
  @IsOptional() @IsArray() @IsString({ each: true }) lookAhead?: string[];
}

function ym(): string {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

@ApiTags("reports")
@ApiBearerAuth()
@Controller()
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Post("projects/:projectId/reports/monthly")
  @Roles(Role.SITE_ENGINEER, Role.PROJECT_MANAGER, Role.ORG_ADMIN)
  @HttpCode(201)
  @ApiQuery({ name: "period", required: false, example: "2026-06" })
  @ApiOperation({ summary: "Generate the monthly docx + pdf report" })
  generate(
    @CurrentUser() actor: AuthUser,
    @Param("projectId") projectId: string,
    @Body() dto: GenerateReportDto,
    @Query("period") period?: string,
  ) {
    return this.reports.generateMonthly(actor, projectId, period ?? ym(), dto.lookAhead ?? []);
  }

  @Get("projects/:projectId/reports")
  @ApiOperation({ summary: "List generated reports" })
  list(@CurrentUser() actor: AuthUser, @Param("projectId") projectId: string) {
    return this.reports.list(actor, projectId);
  }

  @Get("reports/:id")
  @ApiOperation({ summary: "Get a report with download URLs" })
  get(@CurrentUser() actor: AuthUser, @Param("id") id: string) {
    return this.reports.get(actor, id);
  }
}
