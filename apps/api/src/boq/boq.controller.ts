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
  Res,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from "@nestjs/swagger";
import { BoqItemStatus, Role } from "@prisma/client";
import { Type } from "class-transformer";
import {
  IsArray,
  IsBase64,
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";
import type { Response } from "express";
import { BoqService, MAX_FILE_BYTES, type SearchQuery } from "./boq.service";
import { Roles } from "../common/decorators/roles.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthUser } from "../common/auth-user";

class UploadDto {
  @IsString() @MinLength(1) @MaxLength(255) fileName!: string;
  @IsString() @IsBase64() @MaxLength(Math.ceil((MAX_FILE_BYTES * 4) / 3) + 8) contentBase64!: string;
  @IsOptional() @IsString() @MaxLength(200) name?: string;
  /** Format description: { table: { sheets, headerRow, columns } } or { xml: { itemTag, groupTag, fields } }. */
  @IsOptional() @IsObject() schema?: Record<string, unknown>;
}

class PlaceDto {
  @IsString() chapterCode!: string;
  @IsString() subchapterCode!: string;
}

class ConfirmAllDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(5) minConfidence?: number;
}

class ClassifyDto {
  @IsString() @MinLength(2) @MaxLength(5000) text!: string;
  @IsOptional() @IsArray() @IsString({ each: true }) headings?: string[];
}

class ItemsQuery {
  @IsOptional() @IsString() chapter?: string;
  @IsOptional() @IsString() subchapter?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(5) maxConfidence?: number;
  @IsOptional() @IsEnum(BoqItemStatus) status?: BoqItemStatus;
}

class SearchDto implements SearchQuery {
  @IsOptional() @IsString() @MaxLength(200) q?: string;
  @IsOptional() @IsString() chapter?: string;
  @IsOptional() @IsString() subchapter?: string;
  @IsOptional() @IsString() projectId?: string;
  @IsOptional() @IsString() @MaxLength(20) unit?: string;
  @IsOptional() @Type(() => Number) @IsNumber() minQuantity?: number;
  @IsOptional() @Type(() => Number) @IsNumber() maxQuantity?: number;
  @IsOptional() @Type(() => Number) @IsNumber() minRate?: number;
  @IsOptional() @Type(() => Number) @IsNumber() maxRate?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(200) pageSize?: number;
}

class ExportSearchDto extends SearchDto {
  @IsOptional() @IsIn(["csv", "xlsx", "xml"]) format?: "csv" | "xlsx" | "xml";
}

const EDITORS = [Role.PROJECT_MANAGER, Role.SITE_ENGINEER, Role.ORG_ADMIN];

@ApiTags("boq")
@ApiBearerAuth()
@Controller()
export class BoqController {
  constructor(private readonly boq: BoqService) {}

  @Get("boq/reference")
  @ApiOperation({ summary: "Reference structure (chapters → sub-chapters) and classifier settings" })
  reference() {
    return this.boq.reference();
  }

  @Post("boq/classify")
  @HttpCode(200)
  @ApiOperation({ summary: "Classify one work description (with per-term I_f / I_p / I_e explanation)" })
  classify(@CurrentUser() actor: AuthUser, @Body() dto: ClassifyDto) {
    return this.boq.classifyText(actor, dto.text, dto.headings ?? []);
  }

  // ---- acquisition ----

  @Post("projects/:projectId/boq/preview")
  @Roles(...EDITORS)
  @HttpCode(200)
  @ApiOperation({ summary: "Read an Excel/CSV/XML BoQ and show the detected layout + placements, without saving" })
  preview(@CurrentUser() actor: AuthUser, @Param("projectId") projectId: string, @Body() dto: UploadDto) {
    return this.boq.preview(actor, projectId, dto);
  }

  @Post("projects/:projectId/boq")
  @Roles(...EDITORS)
  @ApiOperation({ summary: "Import a BoQ file: extract work descriptions and classify them into the reference structure" })
  import(@CurrentUser() actor: AuthUser, @Param("projectId") projectId: string, @Body() dto: UploadDto) {
    return this.boq.import(actor, projectId, dto);
  }

  @Get("projects/:projectId/boq")
  @ApiOperation({ summary: "BoQ documents of a project" })
  listForProject(@CurrentUser() actor: AuthUser, @Param("projectId") projectId: string) {
    return this.boq.listDocuments(actor, projectId);
  }

  @Get("boq/documents")
  @ApiOperation({ summary: "All BoQ documents visible to the caller" })
  list(@CurrentUser() actor: AuthUser) {
    return this.boq.listDocuments(actor);
  }

  // ---- edition ----

  @Get("boq/documents/:id")
  @ApiOperation({ summary: "Document summary: chapters, sub-chapters, totals, colour scale, validation accuracy" })
  document(@CurrentUser() actor: AuthUser, @Param("id") id: string) {
    return this.boq.documentSummary(actor, id);
  }

  @Get("boq/documents/:id/items")
  @ApiQuery({ name: "chapter", required: false, description: "Chapter code, or 'none' for unclassified" })
  @ApiQuery({ name: "subchapter", required: false })
  @ApiQuery({ name: "maxConfidence", required: false, description: "Only items at or below this colour level (1 red … 5 green)" })
  @ApiQuery({ name: "status", enum: BoqItemStatus, required: false })
  @ApiOperation({ summary: "Work descriptions of a document" })
  items(@CurrentUser() actor: AuthUser, @Param("id") id: string, @Query() q: ItemsQuery) {
    return this.boq.items(actor, id, q);
  }

  @Patch("boq/items/:id")
  @Roles(...EDITORS)
  @ApiOperation({ summary: "Place an item in another chapter/sub-chapter (the correction trains the classifier)" })
  place(@CurrentUser() actor: AuthUser, @Param("id") id: string, @Body() dto: PlaceDto) {
    return this.boq.placeItem(actor, id, dto.chapterCode, dto.subchapterCode);
  }

  @Post("boq/items/:id/confirm")
  @Roles(...EDITORS)
  @HttpCode(200)
  @ApiOperation({ summary: "Confirm the classifier's placement" })
  confirm(@CurrentUser() actor: AuthUser, @Param("id") id: string) {
    return this.boq.confirmItem(actor, id);
  }

  @Post("boq/documents/:id/confirm")
  @Roles(...EDITORS)
  @HttpCode(200)
  @ApiOperation({ summary: "Confirm all automatic placements at or above a confidence level (default 5 = green)" })
  confirmAll(@CurrentUser() actor: AuthUser, @Param("id") id: string, @Body() dto: ConfirmAllDto) {
    return this.boq.confirmAll(actor, id, dto.minConfidence ?? 5);
  }

  @Post("boq/documents/:id/reclassify")
  @Roles(...EDITORS)
  @HttpCode(200)
  @ApiOperation({ summary: "Re-run the classifier (with learnt corrections) on unvalidated items" })
  reclassify(@CurrentUser() actor: AuthUser, @Param("id") id: string) {
    return this.boq.reclassify(actor, id);
  }

  @Delete("boq/documents/:id")
  @Roles(...EDITORS)
  @ApiOperation({ summary: "Delete a BoQ document and its items" })
  remove(@CurrentUser() actor: AuthUser, @Param("id") id: string) {
    return this.boq.deleteDocument(actor, id);
  }

  // ---- retrieval ----

  @Get("boq/search")
  @ApiOperation({ summary: "Query the integrated repository across projects (filters + aggregates)" })
  search(@CurrentUser() actor: AuthUser, @Query() q: SearchDto) {
    return this.boq.search(actor, q);
  }

  @Get("boq/search/export")
  @ApiOperation({ summary: "Export search results (csv | xlsx | xml)" })
  async exportSearch(@CurrentUser() actor: AuthUser, @Query() q: ExportSearchDto, @Res() res: Response) {
    const { format, ...query } = q;
    const file = await this.boq.export(actor, { query, format: format ?? "xlsx" });
    send(res, file);
  }

  @Get("boq/documents/:id/export")
  @ApiQuery({ name: "format", enum: ["csv", "xlsx", "xml"], required: false })
  @ApiOperation({ summary: "Export a document laid out in the reference structure" })
  async exportDocument(
    @CurrentUser() actor: AuthUser,
    @Param("id") id: string,
    @Query("format") format: string | undefined,
    @Res() res: Response,
  ) {
    const f = format === "csv" || format === "xml" ? format : "xlsx";
    const file = await this.boq.export(actor, { documentId: id, format: f });
    send(res, file);
  }
}

function send(res: Response, file: { body: Buffer; contentType: string; fileName: string }) {
  res.setHeader("Content-Type", file.contentType);
  res.setHeader("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(file.fileName)}`);
  res.send(file.body);
}
