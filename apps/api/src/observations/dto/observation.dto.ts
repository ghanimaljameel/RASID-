import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { ObservationType, Severity } from "@prisma/client";
import {
  IsEnum,
  IsISO8601,
  IsOptional,
  IsString,
} from "class-validator";

export class CreateObservationDto {
  @ApiProperty({ enum: ObservationType })
  @IsEnum(ObservationType)
  type!: ObservationType;

  @ApiProperty({ enum: Severity })
  @IsEnum(Severity)
  severity!: Severity;

  @ApiProperty()
  @IsString()
  zoneId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  voiceNoteId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  assignedToId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsISO8601()
  dueAt?: string;
}

export class AssignObservationDto {
  @ApiProperty()
  @IsString()
  assignedToId!: string;
}
