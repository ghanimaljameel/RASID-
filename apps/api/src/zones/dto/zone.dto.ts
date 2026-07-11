import { ApiProperty, ApiPropertyOptional, PartialType } from "@nestjs/swagger";
import { IsInt, IsOptional, IsString, Min, MinLength } from "class-validator";

export class CreateZoneDto {
  @ApiProperty({ example: "Zone 4" })
  @IsString()
  @MinLength(1)
  name!: string;

  @ApiProperty({ example: "المنطقة 4" })
  @IsString()
  @MinLength(1)
  nameAr!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}

export class UpdateZoneDto extends PartialType(CreateZoneDto) {}
