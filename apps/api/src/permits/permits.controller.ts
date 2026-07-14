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
import { PermitStatus, PermitType, Role } from "@prisma/client";
import { PermitsService } from "./permits.service";
import { CreatePermitDto, PermitNoteDto } from "./dto/permit.dto";
import { Roles } from "../common/decorators/roles.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthUser } from "../common/auth-user";

const REQUESTERS = [
  Role.FOREMAN,
  Role.SITE_ENGINEER,
  Role.PROJECT_MANAGER,
  Role.HSE_OFFICER,
  Role.ORG_ADMIN,
];
const APPROVERS = [Role.HSE_OFFICER, Role.PROJECT_MANAGER, Role.ORG_ADMIN];

@ApiTags("permits")
@ApiBearerAuth()
@Controller()
export class PermitsController {
  constructor(private readonly permits: PermitsService) {}

  @Post("projects/:projectId/permits")
  @Roles(...REQUESTERS)
  @ApiOperation({ summary: "Request a permit" })
  request(
    @CurrentUser() actor: AuthUser,
    @Param("projectId") projectId: string,
    @Body() dto: CreatePermitDto,
  ) {
    return this.permits.request(actor, projectId, dto);
  }

  @Get("projects/:projectId/permits")
  @ApiOperation({ summary: "List permits" })
  list(
    @CurrentUser() actor: AuthUser,
    @Param("projectId") projectId: string,
    @Query("status") status?: PermitStatus,
    @Query("type") type?: PermitType,
  ) {
    return this.permits.list(actor, projectId, { status, type });
  }

  @Get("permits/:id")
  @ApiOperation({ summary: "Get a permit with its timeline" })
  get(@CurrentUser() actor: AuthUser, @Param("id") id: string) {
    return this.permits.get(actor, id);
  }

  @Post("permits/:id/approve")
  @Roles(...APPROVERS)
  @HttpCode(200)
  @ApiOperation({ summary: "Approve a permit" })
  approve(@CurrentUser() actor: AuthUser, @Param("id") id: string) {
    return this.permits.approve(actor, id);
  }

  @Post("permits/:id/activate")
  @Roles(...APPROVERS)
  @HttpCode(200)
  @ApiOperation({ summary: "Activate a permit (fire-watch rule for hot work)" })
  activate(@CurrentUser() actor: AuthUser, @Param("id") id: string) {
    return this.permits.activate(actor, id);
  }

  @Post("permits/:id/hold")
  @Roles(...APPROVERS)
  @HttpCode(200)
  @ApiOperation({ summary: "Hold a permit" })
  hold(
    @CurrentUser() actor: AuthUser,
    @Param("id") id: string,
    @Body() dto: PermitNoteDto,
  ) {
    return this.permits.hold(actor, id, dto.note);
  }

  @Post("permits/:id/close")
  @Roles(...APPROVERS)
  @HttpCode(200)
  @ApiOperation({ summary: "Close a permit" })
  close(
    @CurrentUser() actor: AuthUser,
    @Param("id") id: string,
    @Body() dto: PermitNoteDto,
  ) {
    return this.permits.close(actor, id, dto.note);
  }

  @Post("permits/:id/reject")
  @Roles(...APPROVERS)
  @HttpCode(200)
  @ApiOperation({ summary: "Reject a permit" })
  reject(
    @CurrentUser() actor: AuthUser,
    @Param("id") id: string,
    @Body() dto: PermitNoteDto,
  ) {
    return this.permits.reject(actor, id, dto.note);
  }
}
