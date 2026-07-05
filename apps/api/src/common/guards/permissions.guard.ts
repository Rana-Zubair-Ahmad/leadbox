import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import {
  PERMISSIONS_KEY,
  PERMISSIONS_MODE_KEY,
  PermissionKey,
  PermissionsMode,
  RequestUser,
  hasAllPermissions,
  hasAnyPermission,
} from "@leadbox/shared";

/** Enforces permission metadata set by @RequirePermissions / @RequireAnyPermission. */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<PermissionKey[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!required || required.length === 0) {
      return true;
    }

    const mode = this.reflector.getAllAndOverride<PermissionsMode>(PERMISSIONS_MODE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]) ?? "all";

    const request = context.switchToHttp().getRequest<{ user?: RequestUser }>();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException("Authentication required");
    }

    const allowed =
      mode === "any"
        ? hasAnyPermission(user.permissions, required)
        : hasAllPermissions(user.permissions, required);

    if (!allowed) {
      throw new ForbiddenException("Insufficient permissions");
    }

    return true;
  }
}
