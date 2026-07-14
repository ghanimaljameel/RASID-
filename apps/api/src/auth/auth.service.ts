import {
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import type { User } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { verifySecret } from "../common/crypto";
import type {
  AccessTokenPayload,
  RefreshTokenPayload,
} from "../common/auth-user";

export interface TokenBundle {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    orgId: string;
    role: User["role"];
    fullName: string;
    fullNameAr: string;
    locale: User["locale"];
  };
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  /** Web login: email + password (spec §6). */
  async loginWeb(email: string, password: string): Promise<TokenBundle> {
    const user = await this.prisma.db.user.findUnique({ where: { email } });
    if (!user || !user.isActive || !user.passwordHash) {
      throw new UnauthorizedException("Invalid credentials");
    }
    if (!(await verifySecret(password, user.passwordHash))) {
      throw new UnauthorizedException("Invalid credentials");
    }
    return this.issueTokens(user);
  }

  /** Field login: phone + 6-digit PIN (spec §6/§7). */
  async loginField(phone: string, pin: string): Promise<TokenBundle> {
    const user = await this.prisma.db.user.findUnique({ where: { phone } });
    if (!user || !user.isActive || !user.pinHash) {
      throw new UnauthorizedException("Invalid credentials");
    }
    if (!(await verifySecret(pin, user.pinHash))) {
      throw new UnauthorizedException("Invalid credentials");
    }
    return this.issueTokens(user);
  }

  /** Exchange a valid refresh token for a fresh token bundle. */
  async refresh(refreshToken: string): Promise<TokenBundle> {
    let payload: RefreshTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<RefreshTokenPayload>(refreshToken, {
        secret: this.config.getOrThrow<string>("JWT_REFRESH_SECRET"),
      });
    } catch {
      throw new UnauthorizedException("Invalid refresh token");
    }
    const user = await this.prisma.db.user.findUnique({
      where: { id: payload.sub },
    });
    if (!user || !user.isActive || user.tokenVersion !== payload.tv) {
      throw new UnauthorizedException("Refresh token revoked");
    }
    return this.issueTokens(user);
  }

  /** Logout: bump tokenVersion so existing refresh tokens are rejected. */
  async logout(userId: string): Promise<void> {
    await this.prisma.db.user.update({
      where: { id: userId },
      data: { tokenVersion: { increment: 1 } },
    });
  }

  private async issueTokens(user: User): Promise<TokenBundle> {
    const accessPayload: AccessTokenPayload = {
      sub: user.id,
      orgId: user.orgId,
      role: user.role,
    };
    const refreshPayload: RefreshTokenPayload = {
      sub: user.id,
      tv: user.tokenVersion,
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwt.signAsync(accessPayload, {
        secret: this.config.getOrThrow<string>("JWT_ACCESS_SECRET"),
        expiresIn: this.config.get<string>("JWT_ACCESS_TTL") ?? "15m",
      }),
      this.jwt.signAsync(refreshPayload, {
        secret: this.config.getOrThrow<string>("JWT_REFRESH_SECRET"),
        expiresIn: this.config.get<string>("JWT_REFRESH_TTL") ?? "30d",
      }),
    ]);

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        orgId: user.orgId,
        role: user.role,
        fullName: user.fullName,
        fullNameAr: user.fullNameAr,
        locale: user.locale,
      },
    };
  }
}
