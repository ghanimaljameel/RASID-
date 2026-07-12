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
import {
  ObservationStatus,
  ObservationType,
  Role,
  Severity,
} from "@prisma/client";
import { ObservationsService } from "./observations.service";
import {
  AssignObservationDto,
  CreateObservationDto,
} from "./dto/observation.dto";
import { Roles } from "../common/decorators/roles.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthUser } from "../common/auth-user";

const RAISERS = [
  Role.FOREMAN,
  Role.SITE_ENGINEER,
  Role.HSE_OFFICER,
  Role.PROJECT_MANAGER,
  Role.ORG_ADMIN,
];
const HANDLERS = [
  Role.HSE_OFFICER,
  Role.SITE_ENGINEER,
  Role.PROJECT_MANAGER,
  Role.ORG_ADMIN,
];

@ApiTags("observations")
@ApiBearerAuth()
@Controller()
export class ObservationsController {
  constructor(private readonly observations: ObservationsService) {}

  @Post("projects/:projectId/observations")
  @Roles(...RAISERS)
  @ApiOperation({ summary: "Raise an observation" })
  create(
    @CurrentUser() actor: AuthUser,
    @Param("projectId") projectId: string,
    @Body() dto: CreateObservationDto,
  ) {
    return this.observations.create(actor, projectId, dto);
  }

  @Get("projects/:projectId/observations")
  @ApiOperation({ summary: "List observations" })
  list(
    @CurrentUser() actor: AuthUser,
    @Param("projectId") projectId: string,
    @Query("status") status?: ObservationStatus,
    @Query("severity") severity?: Severity,
    @Query("type") type?: ObservationType,
  ) {
    return this.observations.list(actor, projectId, { status, severity, type });
  }

  @Get("observations/:id")
  @ApiOperation({ summary: "Get an observation" })
  get(@CurrentUser() actor: AuthUser, @Param("id") id: string) {
    return this.observations.get(actor, id);
  }

  @Post("observations/:id/assign")
  @Roles(...HANDLERS)
  @HttpCode(200)
  @ApiOperation({ summary: "Assign an observation" })
  assign(
    @CurrentUser() actor: AuthUser,
    @Param("id") id: string,
    @Body() dto: AssignObservationDto,
  ) {
    return this.observations.assign(actor, id, dto.assignedToId);
  }

  @Post("observations/:id/close")
  @Roles(...HANDLERS)
  @HttpCode(200)
  @ApiOperation({ summary: "Close an observation" })
  close(@CurrentUser() actor: AuthUser, @Param("id") id: string) {
    return this.observations.close(actor, id);
  }
}
