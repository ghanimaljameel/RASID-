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
import { Role, SosStatus } from "@prisma/client";
import { IsNumber, IsOptional, IsString } from "class-validator";
import { SosService } from "./sos.service";
import { Roles } from "../common/decorators/roles.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthUser } from "../common/auth-user";

class RaiseSosDto {
  @IsOptional() @IsString() zoneId?: string;
  @IsOptional() @IsNumber() lat?: number;
  @IsOptional() @IsNumber() lng?: number;
  @IsOptional() @IsString() note?: string;
}
class ResolveSosDto {
  @IsOptional() @IsString() note?: string;
}

const RESPONDERS = [
  Role.HSE_OFFICER,
  Role.PROJECT_MANAGER,
  Role.SITE_ENGINEER,
  Role.ORG_ADMIN,
];

@ApiTags("sos")
@ApiBearerAuth()
@Controller()
export class SosController {
  constructor(private readonly sos: SosService) {}

  @Post("projects/:projectId/sos")
  @HttpCode(201)
  @ApiOperation({ summary: "Raise an SOS (broadcasts + notifies HSE/PM)" })
  raise(
    @CurrentUser() actor: AuthUser,
    @Param("projectId") projectId: string,
    @Body() dto: RaiseSosDto,
  ) {
    return this.sos.raise(actor, projectId, dto);
  }

  @Get("projects/:projectId/sos")
  @ApiOperation({ summary: "List SOS alerts" })
  list(
    @CurrentUser() actor: AuthUser,
    @Param("projectId") projectId: string,
    @Query("status") status?: SosStatus,
  ) {
    return this.sos.list(actor, projectId, status);
  }

  @Post("sos/:id/respond")
  @Roles(...RESPONDERS)
  @HttpCode(200)
  @ApiOperation({ summary: "Acknowledge/respond (records response time)" })
  respond(@CurrentUser() actor: AuthUser, @Param("id") id: string) {
    return this.sos.respond(actor, id);
  }

  @Post("sos/:id/resolve")
  @Roles(...RESPONDERS)
  @HttpCode(200)
  @ApiOperation({ summary: "Resolve an SOS" })
  resolve(
    @CurrentUser() actor: AuthUser,
    @Param("id") id: string,
    @Body() dto: ResolveSosDto,
  ) {
    return this.sos.resolve(actor, id, dto.note);
  }
}
