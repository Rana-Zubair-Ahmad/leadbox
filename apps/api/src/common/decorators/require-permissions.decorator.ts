import { SetMetadata } from "@nestjs/common";
import {
  PERMISSIONS_KEY,
  PERMISSIONS_MODE_KEY,
  PermissionKey,
  PermissionsMode,
} from "@leadbox/shared";

/** Require one or more permissions on a route handler. */
export const RequirePermissions = (
  ...permissions: PermissionKey[]
): MethodDecorator & ClassDecorator =>
  SetMetadata(PERMISSIONS_KEY, permissions);

/** Require any one of the listed permissions (default mode is "all"). */
export const RequireAnyPermission = (
  ...permissions: PermissionKey[]
): MethodDecorator & ClassDecorator => {
  return (
    target: object,
    propertyKey?: string | symbol,
    descriptor?: PropertyDescriptor,
  ) => {
    RequirePermissions(...permissions)(target, propertyKey!, descriptor!);
    SetMetadata(PERMISSIONS_MODE_KEY, "any" satisfies PermissionsMode)(
      target,
      propertyKey!,
      descriptor!,
    );
  };
};
