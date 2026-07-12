import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { IncidentStatus, IncidentType, Role } from "@prisma/client";
import { IsEnum, IsISO8601, IsInt, IsOptional, IsString, Min } from "class-validator";
import { IncidentsService } from "./incidents.service";
import { Roles } from "../common/decorators/roles.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthUser } from "../common/auth-user";

class CreateIncidentDto {
  @IsEnum(IncidentType) type!: IncidentType;
  @IsOptional() @IsString() zoneId?: string;
  @IsString() description!: string;
  @IsISO8601() occurredAt!: string;
  @IsOptional() @IsInt() @Min(0) responseSeconds?: number;
}

const HANDLERS = [
  Role.HSE_OFFICER,
  Role.SITE_ENGINEER,
  Role.PROJECT_MANAGER,
  Role.ORG_ADMIN,
];

@ApiTags("incidents")
@ApiBearerAuth()
@Controller()
export class IncidentsController {
  constructor(private readonly incidents: IncidentsService) {}

  @Post("projects/:projectId/incidents")
  @Roles(...HANDLERS)
  @ApiOperation({ summary: "Report an incident" })
  create(
    @CurrentUser() actor: AuthUser,
    @Param("projectId") projectId: string,
    @Body() dto: CreateIncidentDto,
  ) {
    return this.incidents.create(actor, projectId, {
      type: dto.type,
      zoneId: dto.zoneId,
      description: dto.description,
      occurredAt: new Date(dto.occurredAt),
      responseSeconds: dto.responseSeconds,
    });
  }

  @Get("projects/:projectId/incidents")
  @ApiOperation({ summary: "List incidents" })
  list(
    @CurrentUser() actor: AuthUser,
    @Param("projectId") projectId: string,
    @Query("status") status?: IncidentStatus,
  ) {
    return this.incidents.list(actor, projectId, status);
  }

  @Get("incidents/:id")
  @ApiOperation({ summary: "Get an incident" })
  get(@CurrentUser() actor: AuthUser, @Param("id") id: string) {
    return this.incidents.get(actor, id);
  }

  @Post("incidents/:id/investigate")
  @Roles(...HANDLERS)
  @HttpCode(200)
  @ApiOperation({ summary: "Move an incident to investigating" })
  investigate(@CurrentUser() actor: AuthUser, @Param("id") id: string) {
    return this.incidents.setStatus(actor, id, IncidentStatus.INVESTIGATING);
  }

  @Post("incidents/:id/close")
  @Roles(...HANDLERS)
  @HttpCode(200)
  @ApiOperation({ summary: "Close an incident" })
  close(@CurrentUser() actor: AuthUser, @Param("id") id: string) {
    return this.incidents.setStatus(actor, id, IncidentStatus.CLOSED);
  }
}
