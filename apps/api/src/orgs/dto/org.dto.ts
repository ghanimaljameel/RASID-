import { ApiProperty, ApiPropertyOptional, PartialType } from "@nestjs/swagger";
import { IsOptional, IsString, IsUrl, MinLength } from "class-validator";

export class CreateOrgDto {
  @ApiProperty({ example: "Karbala Grand Development" })
  @IsString()
  @MinLength(2)
  name!: string;

  @ApiProperty({ example: "كربلاء الكبرى للتطوير" })
  @IsString()
  @MinLength(2)
  nameAr!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUrl()
  logoUrl?: string;
}

export class UpdateOrgDto extends PartialType(CreateOrgDto) {}
