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
import { ProjectsService } from "./projects.service";
import { CreateProjectDto, UpdateProjectDto } from "./dto/project.dto";
import { Roles } from "../common/decorators/roles.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthUser } from "../common/auth-user";

@ApiTags("projects")
@ApiBearerAuth()
@Controller("projects")
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Post()
  @Roles(Role.ORG_ADMIN)
  @ApiOperation({ summary: "Create a project" })
  create(@CurrentUser() actor: AuthUser, @Body() dto: CreateProjectDto) {
    return this.projects.create(actor, dto);
  }

  @Get()
  @ApiOperation({ summary: "List projects in scope" })
  list(@CurrentUser() actor: AuthUser) {
    return this.projects.list(actor);
  }

  @Get(":id")
  @ApiOperation({ summary: "Get a project" })
  get(@CurrentUser() actor: AuthUser, @Param("id") id: string) {
    return this.projects.get(actor, id);
  }

  @Get(":id/summary")
  @ApiOperation({ summary: "Dashboard KPI bundle" })
  summary(@CurrentUser() actor: AuthUser, @Param("id") id: string) {
    return this.projects.summary(actor, id);
  }

  @Patch(":id")
  @Roles(Role.ORG_ADMIN, Role.PROJECT_MANAGER)
  @ApiOperation({ summary: "Update a project" })
  update(
    @CurrentUser() actor: AuthUser,
    @Param("id") id: string,
    @Body() dto: UpdateProjectDto,
  ) {
    return this.projects.update(actor, id, dto);
  }

  @Delete(":id")
  @Roles(Role.ORG_ADMIN)
  @ApiOperation({ summary: "Delete a project" })
  remove(@CurrentUser() actor: AuthUser, @Param("id") id: string) {
    return this.projects.remove(actor, id);
  }
}
