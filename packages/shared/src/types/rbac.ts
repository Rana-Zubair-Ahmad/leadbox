import type { PermissionKey } from "../permissions";

/** Authenticated request user — JWT payload enriched with resolved permissions. */
export interface RequestUser {
  sub: string;
  email: string;
  organizationId: string;
  roleId: string;
  roleSlug: string;
  roleName: string;
  permissions: PermissionKey[];
}

/** Tenant context propagated to services via AsyncLocalStorage. */
export interface TenantContext {
  organizationId: string;
  userId: string;
  roleId: string;
  permissions: PermissionKey[];
}

/** Role summary returned by roles API and embedded in auth responses. */
export interface RoleSummary {
  id: string;
  name: string;
  slug: string;
  description?: string;
  permissionKeys: PermissionKey[];
  isSystem: boolean;
}

/** Global permission catalog entry. */
export interface PermissionSummary {
  key: PermissionKey;
  resource: string;
  action: string;
  description: string;
}
