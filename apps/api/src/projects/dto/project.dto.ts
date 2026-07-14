import { ApiProperty, ApiPropertyOptional, PartialType } from "@nestjs/swagger";
import { ProjectStatus } from "@prisma/client";
import {
  IsEnum,
  IsInt,
  IsISO8601,
  IsLatitude,
  IsLongitude,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
} from "class-validator";

export class CreateProjectDto {
  @ApiProperty({ example: "Package 2" })
  @IsString()
  @MinLength(2)
  name!: string;

  @ApiProperty({ example: "الحزمة 2" })
  @IsString()
  @MinLength(2)
  nameAr!: string;

  @ApiProperty({ example: "KGD-P2" })
  @IsString()
  @MinLength(2)
  code!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsLatitude()
  lat?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsLongitude()
  lng?: number;

  @ApiPropertyOptional({ example: "2026-01-01" })
  @IsOptional()
  @IsISO8601()
  startDate?: string;

  @ApiPropertyOptional({ example: "2026-12-31" })
  @IsOptional()
  @IsISO8601()
  plannedEndDate?: string;

  @ApiPropertyOptional({ enum: ProjectStatus })
  @IsOptional()
  @IsEnum(ProjectStatus)
  status?: ProjectStatus;

  @ApiPropertyOptional({ example: "IQD" })
  @IsOptional()
  @IsString()
  currency?: string;

  @ApiPropertyOptional({ example: 8 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(24)
  workingHoursPerShift?: number;

  @ApiPropertyOptional({ description: "Target org (SUPER_ADMIN only)" })
  @IsOptional()
  @IsString()
  orgId?: string;
}

export class UpdateProjectDto extends PartialType(CreateProjectDto) {}
