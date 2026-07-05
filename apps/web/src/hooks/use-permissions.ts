"use client";

import { useMemo } from "react";
import type { PermissionKey } from "@leadbox/shared";
import { hasAllPermissions, hasAnyPermission } from "@leadbox/shared";
import { useAuthStore } from "@/stores/auth-store";

/** Read the current user's permission keys from the auth store. */
export function usePermissions() {
  const permissions = useAuthStore((state) => state.user?.permissions ?? []);
  const roleSlug = useAuthStore((state) => state.user?.roleSlug ?? null);
  const roleName = useAuthStore((state) => state.user?.roleName ?? null);

  return useMemo(
    () => ({
      permissions,
      roleSlug,
      roleName,
      can: (required: PermissionKey | PermissionKey[], mode: "all" | "any" = "all") => {
        const keys = Array.isArray(required) ? required : [required];
        return mode === "any"
          ? hasAnyPermission(permissions, keys)
          : hasAllPermissions(permissions, keys);
      },
    }),
    [permissions, roleSlug, roleName],
  );
}
