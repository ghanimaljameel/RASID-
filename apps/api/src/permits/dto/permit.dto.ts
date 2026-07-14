import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { PermitType } from "@prisma/client";
import {
  IsEnum,
  IsISO8601,
  IsObject,
  IsOptional,
  IsString,
  MinLength,
} from "class-validator";

export class CreatePermitDto {
  @ApiProperty({ enum: PermitType })
  @IsEnum(PermitType)
  type!: PermitType;

  @ApiProperty()
  @IsString()
  zoneId!: string;

  @ApiProperty()
  @IsString()
  @MinLength(2)
  description!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsISO8601()
  validFrom?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsISO8601()
  validTo?: string;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  conditions?: Record<string, unknown>;

  @ApiPropertyOptional({ description: "Assigned fire-watch user (hot work)" })
  @IsOptional()
  @IsString()
  fireWatchUserId?: string;
}

export class PermitNoteDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  note?: string;
}
