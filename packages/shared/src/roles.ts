import type { PermissionKey } from "./permissions";

/** Default roles created when a new organization registers. */
export const DEFAULT_ORG_ROLES: ReadonlyArray<{
  name: string;
  slug: string;
  description: string;
  permissionKeys: readonly PermissionKey[];
  isSystem: true;
}> = [
  {
    name: "Admin",
    slug: "admin",
    description: "Full access to all features",
    permissionKeys: [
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
    ],
    isSystem: true,
  },
  {
    name: "Manager",
    slug: "manager",
    description: "Manage leads, customers, and team members",
    permissionKeys: [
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
      "billing:read",
      "integrations:read",
      "reports:read",
      "templates:read",
      "templates:write",
      "audit:read",
      "users:read",
      "roles:read",
    ],
    isSystem: true,
  },
  {
    name: "Member",
    slug: "member",
    description: "View and update assigned leads",
    permissionKeys: [
      "leads:read",
      "leads:write",
      "customers:read",
      "deals:read",
      "tasks:read",
      "tasks:write",
      "teams:read",
      "reports:read",
      "templates:read",
    ],
    isSystem: true,
  },
];

/** Built-in role slugs that ship with every organization. */
export const SYSTEM_ROLE_SLUGS = {
  ADMIN: "admin",
  MANAGER: "manager",
  MEMBER: "member",
} as const;
