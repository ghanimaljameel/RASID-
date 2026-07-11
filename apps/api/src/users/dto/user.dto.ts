import { ApiProperty, ApiPropertyOptional, PartialType } from "@nestjs/swagger";
import { Locale, Role } from "@prisma/client";
import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  Length,
  Matches,
  MinLength,
} from "class-validator";

export class CreateUserDto {
  @ApiProperty({ enum: Role })
  @IsEnum(Role)
  role!: Role;

  @ApiProperty({ example: "Ali Hassan" })
  @IsString()
  @MinLength(2)
  fullName!: string;

  @ApiProperty({ example: "علي حسن" })
  @IsString()
  @MinLength(2)
  fullNameAr!: string;

  @ApiProperty({ example: "+9647701234567" })
  @IsString()
  @Matches(/^\+?[0-9]{7,15}$/)
  phone!: string;

  @ApiPropertyOptional({ example: "user@org.iq" })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({ description: "Web password (email users)" })
  @IsOptional()
  @IsString()
  @MinLength(6)
  password?: string;

  @ApiPropertyOptional({ description: "6-digit field PIN (foremen)" })
  @IsOptional()
  @IsString()
  @Matches(/^[0-9]{6}$/)
  pin?: string;

  @ApiPropertyOptional({ enum: Locale })
  @IsOptional()
  @IsEnum(Locale)
  locale?: Locale;

  @ApiPropertyOptional({ description: "Target org (SUPER_ADMIN only)" })
  @IsOptional()
  @IsString()
  orgId?: string;
}

export class UpdateUserDto extends PartialType(CreateUserDto) {}

export class AssignRoleDto {
  @ApiProperty({ enum: Role })
  @IsEnum(Role)
  role!: Role;
}

export class ResetPinDto {
  @ApiProperty({ example: "654321", description: "New 6-digit PIN" })
  @IsString()
  @Length(6, 6)
  @Matches(/^[0-9]{6}$/)
  pin!: string;
}
