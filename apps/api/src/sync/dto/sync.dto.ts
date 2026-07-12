import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  IsArray,
  IsISO8601,
  IsObject,
  IsOptional,
  IsString,
  ValidateNested,
} from "class-validator";

export class SyncOpDto {
  @ApiProperty({ description: "Unique op id (idempotency key)" })
  @IsString()
  opId!: string;

  @ApiProperty({ example: "dailyLog", description: "task|dailyLog|dailyLogPhoto|sos" })
  @IsString()
  entity!: string;

  @ApiProperty({ example: "create", description: "create|update|submit|complete|attachPhoto" })
  @IsString()
  action!: string;

  @ApiProperty({ description: "Entity id (client-generated for creates)" })
  @IsString()
  id!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  projectId?: string;

  @ApiProperty({ example: "2026-07-11T09:00:00Z" })
  @IsISO8601()
  clientCreatedAt!: string;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  data?: Record<string, unknown>;
}

export class SyncPushDto {
  @ApiProperty()
  @IsString()
  deviceId!: string;

  @ApiProperty({ type: [SyncOpDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SyncOpDto)
  ops!: SyncOpDto[];
}

export class SyncPullDto {
  @ApiProperty()
  @IsString()
  deviceId!: string;

  @ApiPropertyOptional({ description: "Cursor from the previous pull" })
  @IsOptional()
  @IsISO8601()
  since?: string;
}
