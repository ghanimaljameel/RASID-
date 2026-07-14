import { Body, Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { ThrottlerGuard } from "@nestjs/throttler";
import { AuthService, TokenBundle } from "./auth.service";
import { FieldLoginDto, LoginDto, RefreshDto } from "./dto/login.dto";
import { Public } from "../common/decorators/public.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthUser } from "../common/auth-user";

@ApiTags("auth")
@Controller("auth")
@UseGuards(ThrottlerGuard) // rate-limit auth (spec §10): 10 req/min per IP
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post("login")
  @HttpCode(200)
  @ApiOperation({ summary: "Web login (email + password)" })
  login(@Body() dto: LoginDto): Promise<TokenBundle> {
    return this.auth.loginWeb(dto.email, dto.password);
  }

  @Public()
  @Post("field-login")
  @HttpCode(200)
  @ApiOperation({ summary: "Field login (phone + 6-digit PIN)" })
  fieldLogin(@Body() dto: FieldLoginDto): Promise<TokenBundle> {
    return this.auth.loginField(dto.phone, dto.pin);
  }

  @Public()
  @Post("refresh")
  @HttpCode(200)
  @ApiOperation({ summary: "Exchange a refresh token for new tokens" })
  refresh(@Body() dto: RefreshDto): Promise<TokenBundle> {
    return this.auth.refresh(dto.refreshToken);
  }

  @Post("logout")
  @HttpCode(204)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Logout — revokes existing refresh tokens" })
  async logout(@CurrentUser() user: AuthUser): Promise<void> {
    await this.auth.logout(user.userId);
  }

  @Get("me")
  @ApiBearerAuth()
  @ApiOperation({ summary: "Current authenticated principal" })
  me(@CurrentUser() user: AuthUser): AuthUser {
    return user;
  }
}
