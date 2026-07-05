"use client";

import type { PermissionKey } from "@leadbox/shared";
import { usePermissions } from "@/hooks/use-permissions";

interface CanAccessProps {
  permission: PermissionKey | PermissionKey[];
  mode?: "all" | "any";
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

/** Renders children only when the user has the required permission(s). */
export function CanAccess({ permission, mode = "all", fallback = null, children }: CanAccessProps) {
  const { can } = usePermissions();

  if (!can(permission, mode)) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}
