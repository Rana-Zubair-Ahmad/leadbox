import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import { RequestUser } from "@leadbox/shared";

/** Ensures the authenticated user has a valid tenant (organization) context. */
@Injectable()
export class TenantGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{ user?: RequestUser }>();
    const user = request.user;

    if (!user?.organizationId || !user.sub) {
      throw new ForbiddenException("Tenant context required");
    }

    return true;
  }
}
