/** Default permission keys seeded on first organization setup (M4). */
export const SYSTEM_PERMISSIONS = [
  "leads:read",
  "leads:write",
  "leads:delete",
  "leads:assign",
  "customers:read",
  "customers:write",
  "deals:read",
  "deals:write",
  "tasks:read",
  "tasks:write",
  "teams:read",
  "teams:write",
  "settings:read",
  "settings:write",
  "billing:read",
  "billing:write",
  "integrations:read",
  "integrations:write",
  "reports:read",
  "templates:read",
  "templates:write",
  "audit:read",
  "users:read",
  "users:write",
  "roles:read",
  "roles:write",
] as const;

/** Valid permission key from the global catalog. */
export type PermissionKey = (typeof SYSTEM_PERMISSIONS)[number];

/** Metadata key for required permissions on route handlers. */
export const PERMISSIONS_KEY = "permissions";

/** Metadata key for permission match mode (all vs any). */
export const PERMISSIONS_MODE_KEY = "permissions_mode";

export type PermissionsMode = "all" | "any";

/** Returns true when user has every required permission. */
export function hasAllPermissions(
  userPermissions: readonly string[],
  required: readonly string[],
): boolean {
  return required.every((key) => userPermissions.includes(key));
}

/** Returns true when user has at least one required permission. */
export function hasAnyPermission(
  userPermissions: readonly string[],
  required: readonly string[],
): boolean {
  return required.some((key) => userPermissions.includes(key));
}

/** Validates permission keys against the system catalog. */
export function isValidPermissionKey(key: string): key is PermissionKey {
  return (SYSTEM_PERMISSIONS as readonly string[]).includes(key);
}
