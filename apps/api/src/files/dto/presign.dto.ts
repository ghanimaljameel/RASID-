import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsString, Matches, MaxLength } from "class-validator";

export class PresignDto {
  @ApiProperty({ example: "image/jpeg" })
  @IsString()
  @Matches(/^[\w.-]+\/[\w.+-]+$/, { message: "mime must be a MIME type" })
  mime!: string;

  @ApiPropertyOptional({ example: "jpg" })
  @IsOptional()
  @IsString()
  @MaxLength(8)
  ext?: string;
}
