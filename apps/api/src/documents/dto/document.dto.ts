import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { DocumentCategory } from "@prisma/client";
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Min,
  MinLength,
  ValidateNested,
} from "class-validator";

export class FileRefDto {
  @ApiProperty({ description: "Storage key from /files/presign" })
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

export class CreateFolderDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  name!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  nameAr!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  parentId?: string;
}

export class CreateDocumentDto {
  @ApiProperty()
  @IsString()
  @MinLength(2)
  title!: string;

  @ApiProperty({ enum: DocumentCategory })
  @IsEnum(DocumentCategory)
  category!: DocumentCategory;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  number?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  folderId?: string;

  @ApiProperty({ type: FileRefDto })
  @ValidateNested()
  @Type(() => FileRefDto)
  file!: FileRefDto;
}

export class AddVersionDto {
  @ApiProperty({ type: FileRefDto })
  @ValidateNested()
  @Type(() => FileRefDto)
  file!: FileRefDto;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  note?: string;
}
