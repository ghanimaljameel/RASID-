import { ApiProperty } from "@nestjs/swagger";
import { IsEmail, IsString, Length, Matches, MinLength } from "class-validator";

export class LoginDto {
  @ApiProperty({ example: "owner@karbala-dev.iq" })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: "secret123" })
  @IsString()
  @MinLength(6)
  password!: string;
}

export class FieldLoginDto {
  @ApiProperty({ example: "+9647701234567" })
  @IsString()
  @Matches(/^\+?[0-9]{7,15}$/, { message: "phone must be a valid number" })
  phone!: string;

  @ApiProperty({ example: "123456", description: "6-digit PIN" })
  @IsString()
  @Length(6, 6)
  @Matches(/^[0-9]{6}$/, { message: "pin must be 6 digits" })
  pin!: string;
}

export class RefreshDto {
  @ApiProperty()
  @IsString()
  refreshToken!: string;
}
