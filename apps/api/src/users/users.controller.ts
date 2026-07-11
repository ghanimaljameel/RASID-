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
import { UsersService } from "./users.service";
import {
  AssignRoleDto,
  CreateUserDto,
  ResetPinDto,
  UpdateUserDto,
} from "./dto/user.dto";
import { Roles } from "../common/decorators/roles.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthUser } from "../common/auth-user";

@ApiTags("users")
@ApiBearerAuth()
@Controller("users")
@Roles(Role.SUPER_ADMIN, Role.ORG_ADMIN)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Post()
  @ApiOperation({ summary: "Create a user (scoped to your org)" })
  create(@CurrentUser() actor: AuthUser, @Body() dto: CreateUserDto) {
    return this.users.create(actor, dto);
  }

  @Get()
  @ApiOperation({ summary: "List users in scope" })
  list(@CurrentUser() actor: AuthUser) {
    return this.users.list(actor);
  }

  @Get(":id")
  @ApiOperation({ summary: "Get a user" })
  get(@CurrentUser() actor: AuthUser, @Param("id") id: string) {
    return this.users.get(actor, id);
  }

  @Patch(":id")
  @ApiOperation({ summary: "Update a user" })
  update(
    @CurrentUser() actor: AuthUser,
    @Param("id") id: string,
    @Body() dto: UpdateUserDto,
  ) {
    return this.users.update(actor, id, dto);
  }

  @Patch(":id/role")
  @ApiOperation({ summary: "Assign a role" })
  assignRole(
    @CurrentUser() actor: AuthUser,
    @Param("id") id: string,
    @Body() dto: AssignRoleDto,
  ) {
    return this.users.assignRole(actor, id, dto);
  }

  @Post(":id/reset-pin")
  @ApiOperation({ summary: "Reset a field user's PIN" })
  resetPin(
    @CurrentUser() actor: AuthUser,
    @Param("id") id: string,
    @Body() dto: ResetPinDto,
  ) {
    return this.users.resetPin(actor, id, dto.pin);
  }

  @Delete(":id")
  @ApiOperation({ summary: "Deactivate a user (soft delete)" })
  remove(@CurrentUser() actor: AuthUser, @Param("id") id: string) {
    return this.users.deactivate(actor, id);
  }
}
