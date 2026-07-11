import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { Role } from "@prisma/client";
import { ZonesService } from "./zones.service";
import { CreateZoneDto, UpdateZoneDto } from "./dto/zone.dto";
import { Roles } from "../common/decorators/roles.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthUser } from "../common/auth-user";

@ApiTags("zones")
@ApiBearerAuth()
@Controller()
export class ZonesController {
  constructor(private readonly zones: ZonesService) {}

  @Post("projects/:projectId/zones")
  @Roles(Role.ORG_ADMIN, Role.PROJECT_MANAGER)
  @ApiOperation({ summary: "Create a zone" })
  create(
    @CurrentUser() actor: AuthUser,
    @Param("projectId") projectId: string,
    @Body() dto: CreateZoneDto,
  ) {
    return this.zones.create(actor, projectId, dto);
  }

  @Get("projects/:projectId/zones")
  @ApiOperation({ summary: "List zones for a project" })
  list(@CurrentUser() actor: AuthUser, @Param("projectId") projectId: string) {
    return this.zones.list(actor, projectId);
  }

  @Get("zones/:id")
  @ApiOperation({ summary: "Get a zone" })
  get(@CurrentUser() actor: AuthUser, @Param("id") id: string) {
    return this.zones.get(actor, id);
  }

  @Patch("zones/:id")
  @Roles(Role.ORG_ADMIN, Role.PROJECT_MANAGER)
  @ApiOperation({ summary: "Update a zone" })
  update(
    @CurrentUser() actor: AuthUser,
    @Param("id") id: string,
    @Body() dto: UpdateZoneDto,
  ) {
    return this.zones.update(actor, id, dto);
  }

  @Delete("zones/:id")
  @Roles(Role.ORG_ADMIN, Role.PROJECT_MANAGER)
  @ApiOperation({ summary: "Delete a zone" })
  remove(@CurrentUser() actor: AuthUser, @Param("id") id: string) {
    return this.zones.remove(actor, id);
  }
}
