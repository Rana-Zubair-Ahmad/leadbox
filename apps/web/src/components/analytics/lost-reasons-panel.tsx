"use client";

import { useEffect, useState } from "react";
import type { LostReasonItem } from "@leadbox/shared";
import { getLostReasons } from "@/lib/api/analytics";
import { useAuthStore } from "@/stores/auth-store";

/** Top reasons deals were marked lost. */
export function LostReasonsPanel() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [items, setItems] = useState<LostReasonItem[] | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    getLostReasons(accessToken)
      .then(setItems)
      .catch(() => setItems(null));
  }, [accessToken]);

  return (
    <div className="rounded-xl border border-border bg-card p-6">
      <h3 className="text-lg font-semibold">Lost Reasons</h3>
      <div className="mt-4 space-y-3">
        {(items ?? []).map((item) => (
          <div key={item.reason} className="flex items-center justify-between text-sm">
            <span className="font-medium">{item.reason}</span>
            <span className="rounded-md bg-muted px-2 py-0.5 tabular-nums">{item.count}</span>
          </div>
        ))}
        {items && items.length === 0 && (
          <p className="text-sm text-muted-foreground">No lost deals yet.</p>
        )}
        {!items && <p className="text-sm text-muted-foreground">Loading…</p>}
      </div>
    </div>
  );
}
