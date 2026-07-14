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
import { Role } from "@prisma/client";
import { IsArray, IsOptional, IsString } from "class-validator";
import { DocumentsService } from "./documents.service";
import { ApprovalService } from "./approval.service";
import {
  AddVersionDto,
  CreateDocumentDto,
  CreateFolderDto,
} from "./dto/document.dto";
import { Roles } from "../common/decorators/roles.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthUser } from "../common/auth-user";

class StartApprovalDto {
  @IsArray() @IsString({ each: true }) steps!: string[];
}
class ApprovalNoteDto {
  @IsOptional() @IsString() note?: string;
}

const EDITORS = [Role.SITE_ENGINEER, Role.PROJECT_MANAGER, Role.ORG_ADMIN];

@ApiTags("documents")
@ApiBearerAuth()
@Controller()
export class DocumentsController {
  constructor(
    private readonly documents: DocumentsService,
    private readonly approval: ApprovalService,
  ) {}

  @Post("projects/:projectId/folders")
  @Roles(...EDITORS)
  @ApiOperation({ summary: "Create a folder" })
  createFolder(
    @CurrentUser() actor: AuthUser,
    @Param("projectId") projectId: string,
    @Body() dto: CreateFolderDto,
  ) {
    return this.documents.createFolder(actor, projectId, dto);
  }

  @Get("projects/:projectId/folders")
  @ApiOperation({ summary: "List folders" })
  listFolders(@CurrentUser() actor: AuthUser, @Param("projectId") projectId: string) {
    return this.documents.listFolders(actor, projectId);
  }

  @Post("projects/:projectId/documents")
  @Roles(...EDITORS)
  @ApiOperation({ summary: "Create a document (with first version)" })
  create(
    @CurrentUser() actor: AuthUser,
    @Param("projectId") projectId: string,
    @Body() dto: CreateDocumentDto,
  ) {
    return this.documents.create(actor, projectId, dto);
  }

  @Get("projects/:projectId/documents")
  @ApiQuery({ name: "search", required: false })
  @ApiQuery({ name: "category", required: false })
  @ApiQuery({ name: "folderId", required: false })
  @ApiOperation({ summary: "List / search documents" })
  list(
    @CurrentUser() actor: AuthUser,
    @Param("projectId") projectId: string,
    @Query("search") search?: string,
    @Query("category") category?: string,
    @Query("folderId") folderId?: string,
  ) {
    return this.documents.list(actor, projectId, { search, category, folderId });
  }

  @Get("documents/:id")
  @ApiOperation({ summary: "Get a document with versions + approval flow" })
  get(@CurrentUser() actor: AuthUser, @Param("id") id: string) {
    return this.documents.get(actor, id);
  }

  @Post("documents/:id/versions")
  @Roles(...EDITORS)
  @ApiOperation({ summary: "Upload a new version" })
  addVersion(
    @CurrentUser() actor: AuthUser,
    @Param("id") id: string,
    @Body() dto: AddVersionDto,
  ) {
    return this.documents.addVersion(actor, id, dto);
  }

  @Post("documents/:id/approval")
  @Roles(...EDITORS)
  @HttpCode(200)
  @ApiOperation({ summary: "Start an ordered approval flow" })
  startApproval(
    @CurrentUser() actor: AuthUser,
    @Param("id") id: string,
    @Body() dto: StartApprovalDto,
  ) {
    return this.approval.start(actor, id, dto.steps);
  }

  @Post("documents/:id/approval/approve")
  @HttpCode(200)
  @ApiOperation({ summary: "Approve the current step" })
  approve(
    @CurrentUser() actor: AuthUser,
    @Param("id") id: string,
    @Body() dto: ApprovalNoteDto,
  ) {
    return this.approval.approve(actor, id, dto.note);
  }

  @Post("documents/:id/approval/reject")
  @HttpCode(200)
  @ApiOperation({ summary: "Reject the current step" })
  reject(
    @CurrentUser() actor: AuthUser,
    @Param("id") id: string,
    @Body() dto: ApprovalNoteDto,
  ) {
    return this.approval.reject(actor, id, dto.note);
  }
}
