import { ApiProperty, ApiPropertyOptional, PartialType } from "@nestjs/swagger";
import {
  IsNumber,
  IsOptional,
  IsString,
  Min,
  MinLength,
} from "class-validator";

export class CreateCrewDto {
  @ApiProperty({ example: "Hassan Kadhim" })
  @IsString()
  @MinLength(2)
  fullName!: string;

  @ApiProperty({ example: "rebar" })
  @IsString()
  @MinLength(1)
  trade!: string;

  @ApiPropertyOptional({ description: "Zone assignment" })
  @IsOptional()
  @IsString()
  zoneId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  badgeNo?: string;

  @ApiPropertyOptional({ example: 35000 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  dailyRate?: number;
}

export class UpdateCrewDto extends PartialType(CreateCrewDto) {}
