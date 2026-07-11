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
import { OrgsService } from "./orgs.service";
import { CreateOrgDto, UpdateOrgDto } from "./dto/org.dto";
import { Roles } from "../common/decorators/roles.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthUser } from "../common/auth-user";

@ApiTags("orgs")
@ApiBearerAuth()
@Controller("orgs")
export class OrgsController {
  constructor(private readonly orgs: OrgsService) {}

  @Post()
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: "Create an organization (SUPER_ADMIN)" })
  create(@Body() dto: CreateOrgDto) {
    return this.orgs.create(dto);
  }

  @Get()
  @ApiOperation({ summary: "List organizations (scoped by role)" })
  list(@CurrentUser() user: AuthUser) {
    return this.orgs.list(user);
  }

  @Get(":id")
  @ApiOperation({ summary: "Get an organization" })
  get(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.orgs.get(user, id);
  }

  @Patch(":id")
  @Roles(Role.SUPER_ADMIN, Role.ORG_ADMIN)
  @ApiOperation({ summary: "Update an organization" })
  update(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Body() dto: UpdateOrgDto,
  ) {
    return this.orgs.update(user, id, dto);
  }

  @Delete(":id")
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: "Delete an organization (SUPER_ADMIN)" })
  remove(@Param("id") id: string) {
    return this.orgs.remove(id);
  }
}
