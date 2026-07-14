import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from "@nestjs/swagger";
import { Role, TaskStatus } from "@prisma/client";
import { TasksService } from "./tasks.service";
import { CreateTaskDto, UpdateTaskDto } from "./dto/task.dto";
import { Roles } from "../common/decorators/roles.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthUser } from "../common/auth-user";

@ApiTags("tasks")
@ApiBearerAuth()
@Controller()
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  @Post("projects/:projectId/tasks")
  @Roles(Role.ORG_ADMIN, Role.PROJECT_MANAGER, Role.SITE_ENGINEER)
  @ApiOperation({ summary: "Create a task" })
  create(
    @CurrentUser() actor: AuthUser,
    @Param("projectId") projectId: string,
    @Body() dto: CreateTaskDto,
  ) {
    return this.tasks.create(actor, projectId, dto);
  }

  @Get("projects/:projectId/tasks")
  @ApiQuery({ name: "status", enum: TaskStatus, required: false })
  @ApiOperation({ summary: "List tasks in a project" })
  list(
    @CurrentUser() actor: AuthUser,
    @Param("projectId") projectId: string,
    @Query("status") status?: TaskStatus,
  ) {
    return this.tasks.list(actor, projectId, status);
  }

  // Must precede tasks/:id so "mine" isn't captured as an id.
  @Get("tasks/mine")
  @ApiQuery({ name: "status", enum: TaskStatus, required: false })
  @ApiOperation({ summary: "Tasks assigned to me (field-app Home)" })
  mine(@CurrentUser() actor: AuthUser, @Query("status") status?: TaskStatus) {
    return this.tasks.listMine(actor, status);
  }

  @Get("tasks/:id")
  @ApiOperation({ summary: "Get a task" })
  get(@CurrentUser() actor: AuthUser, @Param("id") id: string) {
    return this.tasks.get(actor, id);
  }

  @Patch("tasks/:id")
  @Roles(Role.ORG_ADMIN, Role.PROJECT_MANAGER, Role.SITE_ENGINEER)
  @ApiOperation({ summary: "Update a task" })
  update(
    @CurrentUser() actor: AuthUser,
    @Param("id") id: string,
    @Body() dto: UpdateTaskDto,
  ) {
    return this.tasks.update(actor, id, dto);
  }

  @Post("tasks/:id/complete")
  @HttpCode(200)
  @ApiOperation({ summary: "Complete a task (assignee/manager)" })
  complete(@CurrentUser() actor: AuthUser, @Param("id") id: string) {
    return this.tasks.complete(actor, id);
  }

  @Post("tasks/:id/verify")
  @HttpCode(200)
  @Roles(Role.ORG_ADMIN, Role.PROJECT_MANAGER, Role.SITE_ENGINEER)
  @ApiOperation({ summary: "Verify a completed task" })
  verify(@CurrentUser() actor: AuthUser, @Param("id") id: string) {
    return this.tasks.verify(actor, id);
  }

  @Delete("tasks/:id")
  @Roles(Role.ORG_ADMIN, Role.PROJECT_MANAGER, Role.SITE_ENGINEER)
  @ApiOperation({ summary: "Delete a task" })
  remove(@CurrentUser() actor: AuthUser, @Param("id") id: string) {
    return this.tasks.remove(actor, id);
  }
}
