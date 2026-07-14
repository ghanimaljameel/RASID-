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
import { CrewService } from "./crew.service";
import { CreateCrewDto, UpdateCrewDto } from "./dto/crew.dto";
import { Roles } from "../common/decorators/roles.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthUser } from "../common/auth-user";

@ApiTags("crew")
@ApiBearerAuth()
@Controller()
export class CrewController {
  constructor(private readonly crew: CrewService) {}

  @Post("projects/:projectId/crew")
  @Roles(Role.ORG_ADMIN, Role.PROJECT_MANAGER)
  @ApiOperation({ summary: "Add a crew member to the roster" })
  create(
    @CurrentUser() actor: AuthUser,
    @Param("projectId") projectId: string,
    @Body() dto: CreateCrewDto,
  ) {
    return this.crew.create(actor, projectId, dto);
  }

  @Get("projects/:projectId/crew")
  @ApiOperation({ summary: "List the project roster" })
  list(@CurrentUser() actor: AuthUser, @Param("projectId") projectId: string) {
    return this.crew.list(actor, projectId);
  }

  @Get("crew/:id")
  @ApiOperation({ summary: "Get a crew member" })
  get(@CurrentUser() actor: AuthUser, @Param("id") id: string) {
    return this.crew.get(actor, id);
  }

  @Patch("crew/:id")
  @Roles(Role.ORG_ADMIN, Role.PROJECT_MANAGER)
  @ApiOperation({ summary: "Update a crew member" })
  update(
    @CurrentUser() actor: AuthUser,
    @Param("id") id: string,
    @Body() dto: UpdateCrewDto,
  ) {
    return this.crew.update(actor, id, dto);
  }

  @Delete("crew/:id")
  @Roles(Role.ORG_ADMIN, Role.PROJECT_MANAGER)
  @ApiOperation({ summary: "Remove a crew member" })
  remove(@CurrentUser() actor: AuthUser, @Param("id") id: string) {
    return this.crew.remove(actor, id);
  }
}
