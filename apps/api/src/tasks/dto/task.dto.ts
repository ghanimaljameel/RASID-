import { ApiProperty, ApiPropertyOptional, PartialType } from "@nestjs/swagger";
import { TaskPriority } from "@prisma/client";
import {
  IsEnum,
  IsISO8601,
  IsOptional,
  IsString,
  MinLength,
} from "class-validator";

export class CreateTaskDto {
  @ApiProperty({ example: "Fix rebar spacing in grid C" })
  @IsString()
  @MinLength(2)
  title!: string;

  @ApiProperty({ example: "تصحيح تباعد حديد التسليح في المحور C" })
  @IsString()
  @MinLength(2)
  titleAr!: string;

  @ApiProperty({ description: "Zone the task belongs to" })
  @IsString()
  zoneId!: string;

  @ApiProperty({ description: "Assigned foreman (user id)" })
  @IsString()
  assigneeId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ enum: TaskPriority })
  @IsOptional()
  @IsEnum(TaskPriority)
  priority?: TaskPriority;

  @ApiPropertyOptional({ example: "2026-07-15T12:00:00Z" })
  @IsOptional()
  @IsISO8601()
  dueAt?: string;
}

export class UpdateTaskDto extends PartialType(CreateTaskDto) {}
