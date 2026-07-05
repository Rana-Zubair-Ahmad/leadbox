"use client";

import { useEffect, useState } from "react";
import type { RoleSummary } from "@leadbox/shared";
import { CanAccess } from "@/components/auth/can-access";
import { usePermissions } from "@/hooks/use-permissions";
import { listRoles } from "@/lib/api/roles";
import { useAuthStore } from "@/stores/auth-store";

/** Organization roles list — visible to users with roles:read permission. */
export function RolesPanel() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const { roleName } = usePermissions();
  const [roles, setRoles] = useState<RoleSummary[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!accessToken) return;

    listRoles(accessToken)
      .then(setRoles)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [accessToken]);

  return (
    <CanAccess permission="roles:read">
      <section className="rounded-lg border border-border bg-card p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-lg font-semibold">Roles & Permissions</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Your role: <span className="font-medium text-foreground">{roleName}</span>
            </p>
          </div>
        </div>

        {loading && <p className="mt-4 text-sm text-muted-foreground">Loading roles…</p>}
        {error && <p className="mt-4 text-sm text-destructive">{error}</p>}

        {!loading && !error && (
          <ul className="mt-4 divide-y divide-border rounded-md border border-border">
            {roles.map((role) => (
              <li key={role.id} className="flex items-center justify-between px-4 py-3">
                <div>
                  <p className="font-medium">{role.name}</p>
                  <p className="text-xs text-muted-foreground">{role.slug}</p>
                </div>
                <div className="text-right text-xs text-muted-foreground">
                  {role.isSystem ? "System role" : "Custom role"}
                  <p>{role.permissionKeys.length} permissions</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </CanAccess>
  );
}
