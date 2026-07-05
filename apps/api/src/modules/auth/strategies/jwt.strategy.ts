import { Injectable, UnauthorizedException } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { ConfigService } from "@nestjs/config";
import { ExtractJwt, Strategy } from "passport-jwt";
import { JwtPayload, RequestUser } from "@leadbox/shared";
import { PermissionsService } from "../../rbac/services/permissions.service";

/** Validates JWT access tokens and enriches the payload with role permissions. */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly permissionsService: PermissionsService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get<string>("jwt.secret")!,
    });
  }

  async validate(payload: JwtPayload): Promise<RequestUser> {
    try {
      return await this.permissionsService.enrichRequestUser(payload);
    } catch {
      throw new UnauthorizedException("Invalid or expired access token");
    }
  }
}
