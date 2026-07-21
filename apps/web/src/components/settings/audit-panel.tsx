"use client";

import { useEffect, useState } from "react";
import type { AuditLogSummary } from "@leadbox/shared";
import { CanAccess } from "@/components/auth/can-access";
import { listAuditLogs } from "@/lib/api/audit";
import { useAuthStore } from "@/stores/auth-store";

/** Read-only audit trail for the organization. */
export function AuditPanel() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [items, setItems] = useState<AuditLogSummary[]>([]);

  useEffect(() => {
    if (!accessToken) return;
    listAuditLogs(accessToken)
      .then((res) => setItems(res.items))
      .catch(() => setItems([]));
  }, [accessToken]);

  return (
    <CanAccess
      permission="audit:read"
      fallback={
        <p className="text-sm text-muted-foreground">
          You need <code>audit:read</code> to view the audit log.
        </p>
      }
    >
      <div className="space-y-2">
        {items.map((item) => (
          <div key={item.id} className="rounded-lg border border-border px-4 py-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium capitalize">
                {item.action} · {item.resource}
                {item.resourceId ? ` #${item.resourceId.slice(-6)}` : ""}
              </p>
              <p className="text-xs text-muted-foreground">
                {new Date(item.createdAt).toLocaleString()}
              </p>
            </div>
            <p className="mt-1 text-muted-foreground">
              {item.userName ?? item.userId ?? "System"}
              {item.ipAddress ? ` · ${item.ipAddress}` : ""}
            </p>
          </div>
        ))}
        {items.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No audit events yet. Mutating API calls will appear here.
          </p>
        )}
      </div>
    </CanAccess>
  );
}
