import { Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { randomBytes } from "crypto";
import Redis from "ioredis";
import { JwtPayload } from "@leadbox/shared";
import { REDIS_CLIENT } from "../../../database/redis.constants";

interface RefreshSession {
  userId: string;
  organizationId: string;
  email: string;
}

interface TokenSession {
  userId: string;
  email: string;
}

interface InvitationSession extends TokenSession {
  organizationId: string;
}

/** Manages JWT access tokens and Redis-backed refresh/reset/verify tokens. */
@Injectable()
export class TokenService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  createAccessToken(payload: JwtPayload): { accessToken: string; expiresIn: number } {
    const expiresIn = this.parseExpirySeconds(this.config.get<string>("jwt.accessExpiresIn", "15m"));
    const accessToken = this.jwtService.sign(payload, {
      secret: this.config.get<string>("jwt.secret"),
      expiresIn,
    });
    return { accessToken, expiresIn };
  }

  async createRefreshToken(session: RefreshSession): Promise<string> {
    const token = randomBytes(32).toString("hex");
    const ttl = this.parseExpirySeconds(this.config.get<string>("jwt.refreshExpiresIn", "7d"));
    await this.redis.set(`refresh:${token}`, JSON.stringify(session), "EX", ttl);
    return token;
  }

  async validateRefreshToken(token: string): Promise<RefreshSession | null> {
    const data = await this.redis.get(`refresh:${token}`);
    return data ? (JSON.parse(data) as RefreshSession) : null;
  }

  async revokeRefreshToken(token: string): Promise<void> {
    await this.redis.del(`refresh:${token}`);
  }

  async createPasswordResetToken(userId: string, email: string): Promise<string> {
    const token = randomBytes(32).toString("hex");
    await this.redis.set(`reset:${token}`, JSON.stringify({ userId, email }), "EX", 3600);
    return token;
  }

  async validatePasswordResetToken(token: string): Promise<TokenSession | null> {
    const data = await this.redis.get(`reset:${token}`);
    return data ? (JSON.parse(data) as TokenSession) : null;
  }

  async revokePasswordResetToken(token: string): Promise<void> {
    await this.redis.del(`reset:${token}`);
  }

  async createEmailVerificationToken(userId: string, email: string): Promise<string> {
    const token = randomBytes(32).toString("hex");
    await this.redis.set(`verify:${token}`, JSON.stringify({ userId, email }), "EX", 86400);
    return token;
  }

  async validateEmailVerificationToken(token: string): Promise<TokenSession | null> {
    const data = await this.redis.get(`verify:${token}`);
    return data ? (JSON.parse(data) as TokenSession) : null;
  }

  async revokeEmailVerificationToken(token: string): Promise<void> {
    await this.redis.del(`verify:${token}`);
  }

  async createInvitationToken(
    userId: string,
    organizationId: string,
    email: string,
  ): Promise<string> {
    const token = randomBytes(32).toString("hex");
    await this.redis.set(
      `invite:${token}`,
      JSON.stringify({ userId, organizationId, email }),
      "EX",
      604800,
    );
    return token;
  }

  async validateInvitationToken(token: string): Promise<InvitationSession | null> {
    const data = await this.redis.get(`invite:${token}`);
    return data ? (JSON.parse(data) as InvitationSession) : null;
  }

  async revokeInvitationToken(token: string): Promise<void> {
    await this.redis.del(`invite:${token}`);
  }

  getRefreshCookieName(): string {
    return this.config.get<string>("jwt.refreshCookieName", "leadbox_refresh_token");
  }

  getRefreshMaxAgeMs(): number {
    return this.parseExpirySeconds(this.config.get<string>("jwt.refreshExpiresIn", "7d")) * 1000;
  }

  private parseExpirySeconds(value: string): number {
    const match = value.match(/^(\d+)([smhd])$/);
    if (!match) return 900;
    const amount = Number(match[1]);
    const unit = match[2];
    const multipliers: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };
    return amount * (multipliers[unit] ?? 60);
  }
}
