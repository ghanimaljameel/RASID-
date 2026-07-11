import { Body, Controller, Post } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { FilesService } from "./files.service";
import { PresignDto } from "./dto/presign.dto";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthUser } from "../common/auth-user";

@ApiTags("files")
@ApiBearerAuth()
@Controller("files")
export class FilesController {
  constructor(private readonly files: FilesService) {}

  @Post("presign")
  @ApiOperation({ summary: "Get a pre-signed upload URL (≤15 min)" })
  presign(@CurrentUser() actor: AuthUser, @Body() dto: PresignDto) {
    return this.files.presign(actor, dto.mime, dto.ext);
  }
}
