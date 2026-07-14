import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from "@nestjs/swagger";
import { RfiStatus, Role } from "@prisma/client";
import {
  IsISO8601,
  IsOptional,
  IsString,
  MinLength,
} from "class-validator";
import { RfisService } from "./rfis.service";
import { Roles } from "../common/decorators/roles.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthUser } from "../common/auth-user";

class CreateRfiDto {
  @IsString() @MinLength(2) question!: string;
  @IsOptional() @IsString() assignedToOrg?: string;
  @IsOptional() @IsISO8601() dueAt?: string;
}
class AnswerRfiDto {
  @IsString() @MinLength(1) answer!: string;
}

const RAISERS = [
  Role.OWNER_VIEWER,
  Role.SITE_ENGINEER,
  Role.PROJECT_MANAGER,
  Role.ORG_ADMIN,
];
const ANSWERERS = [Role.SITE_ENGINEER, Role.PROJECT_MANAGER, Role.ORG_ADMIN];

@ApiTags("rfis")
@ApiBearerAuth()
@Controller()
export class RfisController {
  constructor(private readonly rfis: RfisService) {}

  @Post("projects/:projectId/rfis")
  @Roles(...RAISERS)
  @ApiOperation({ summary: "Raise an RFI" })
  create(
    @CurrentUser() actor: AuthUser,
    @Param("projectId") projectId: string,
    @Body() dto: CreateRfiDto,
  ) {
    return this.rfis.create(actor, projectId, dto);
  }

  @Get("projects/:projectId/rfis")
  @ApiQuery({ name: "status", enum: RfiStatus, required: false })
  @ApiOperation({ summary: "List RFIs (with overdue flag)" })
  list(
    @CurrentUser() actor: AuthUser,
    @Param("projectId") projectId: string,
    @Query("status") status?: RfiStatus,
  ) {
    return this.rfis.list(actor, projectId, status);
  }

  @Get("rfis/:id")
  @ApiOperation({ summary: "Get an RFI" })
  get(@CurrentUser() actor: AuthUser, @Param("id") id: string) {
    return this.rfis.get(actor, id);
  }

  @Post("rfis/:id/answer")
  @Roles(...ANSWERERS)
  @HttpCode(200)
  @ApiOperation({ summary: "Answer an RFI" })
  answer(
    @CurrentUser() actor: AuthUser,
    @Param("id") id: string,
    @Body() dto: AnswerRfiDto,
  ) {
    return this.rfis.answer(actor, id, dto.answer);
  }

  @Post("rfis/:id/close")
  @Roles(...ANSWERERS)
  @HttpCode(200)
  @ApiOperation({ summary: "Close an RFI" })
  close(@CurrentUser() actor: AuthUser, @Param("id") id: string) {
    return this.rfis.close(actor, id);
  }
}
