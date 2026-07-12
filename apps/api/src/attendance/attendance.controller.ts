import { Body, Controller, Get, Param, Post } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { Role } from "@prisma/client";
import {
  IsArray,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Min,
} from "class-validator";
import { AttendanceService } from "./attendance.service";
import { Roles } from "../common/decorators/roles.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthUser } from "../common/auth-user";

class CreateAttendanceDto {
  @IsString() zoneId!: string;
  @IsISO8601() date!: string;
  @IsInt() @Min(0) headcount!: number;
  @IsOptional() @IsArray() crewMemberIds?: string[];
  @IsOptional() @IsString() note?: string;
}

@ApiTags("attendance")
@ApiBearerAuth()
@Controller()
export class AttendanceController {
  constructor(private readonly attendance: AttendanceService) {}

  @Post("projects/:projectId/attendance")
  @Roles(Role.FOREMAN, Role.SITE_ENGINEER, Role.PROJECT_MANAGER, Role.ORG_ADMIN)
  @ApiOperation({ summary: "Record attendance / check-in" })
  create(
    @CurrentUser() actor: AuthUser,
    @Param("projectId") projectId: string,
    @Body() dto: CreateAttendanceDto,
  ) {
    return this.attendance.create(actor, projectId, dto);
  }

  @Get("projects/:projectId/attendance")
  @ApiOperation({ summary: "List attendance rows" })
  list(@CurrentUser() actor: AuthUser, @Param("projectId") projectId: string) {
    return this.attendance.list(actor, projectId);
  }
}
