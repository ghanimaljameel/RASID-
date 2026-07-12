import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  IsArray,
  IsInt,
  IsISO8601,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from "class-validator";

class EvidenceDto {
  @ApiProperty()
  @IsString()
  key!: string;

  @ApiProperty()
  @IsString()
  mime!: string;

  @ApiProperty()
  @IsInt()
  @Min(1)
  sizeBytes!: number;
}

export class CreateProgressDto {
  @ApiProperty()
  @IsString()
  zoneId!: string;

  @ApiProperty({ example: "2026-06-30" })
  @IsISO8601()
  date!: string;

  @ApiProperty({ example: 63 })
  @IsNumber()
  @Min(0)
  @Max(100)
  plannedPct!: number;

  @ApiProperty({ example: 58 })
  @IsNumber()
  @Min(0)
  @Max(100)
  verifiedPct!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  note?: string;

  @ApiPropertyOptional({ type: [EvidenceDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => EvidenceDto)
  evidence?: EvidenceDto[];
}
