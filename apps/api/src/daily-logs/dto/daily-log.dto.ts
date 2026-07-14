import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsInt,
  IsISO8601,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from "class-validator";

export class CreateDailyLogDto {
  @ApiProperty()
  @IsString()
  zoneId!: string;

  @ApiProperty({ example: "2026-07-11" })
  @IsISO8601()
  date!: string;

  @ApiProperty({ example: 24 })
  @IsInt()
  @Min(0)
  headcount!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  workDone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  workDoneAr?: string;

  @ApiPropertyOptional({ description: "Location for auto weather" })
  @IsOptional()
  @IsNumber()
  lat?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  lng?: number;
}

export class UpdateDailyLogDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  headcount?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  workDone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  workDoneAr?: string;
}

export class AttachPhotoDto {
  @ApiProperty({ description: "Storage key from /files/presign" })
  @IsString()
  key!: string;

  @ApiProperty({ example: "image/jpeg" })
  @IsString()
  mime!: string;

  @ApiProperty({ example: 428193 })
  @IsInt()
  @Min(1)
  sizeBytes!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  caption?: string;

  @ApiProperty({ description: "Capture time (geotag/watermark)", example: "2026-07-11T09:12:00Z" })
  @IsISO8601()
  takenAt!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  lat?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  lng?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  sha256?: string;
}

export class ReturnLogDto {
  @ApiProperty({ example: "Headcount doesn't match attendance; please revise." })
  @IsString()
  reason!: string;
}
