"use client";

import { useEffect, useState } from "react";
import type { SourceBreakdownItem } from "@leadbox/shared";
import { getSourceBreakdown } from "@/lib/api/analytics";
import { useAuthStore } from "@/stores/auth-store";

/** Leads and conversion rates by acquisition source. */
export function SourceBreakdown() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [items, setItems] = useState<SourceBreakdownItem[] | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    getSourceBreakdown(accessToken)
      .then(setItems)
      .catch(() => setItems(null));
  }, [accessToken]);

  const max = Math.max(...(items?.map((i) => i.leads) ?? [0]), 1);

  return (
    <div className="rounded-xl border border-border bg-card p-6">
      <h3 className="text-lg font-semibold">By Source</h3>
      <div className="mt-4 space-y-3">
        {(items ?? []).map((item) => (
          <div key={item.source}>
            <div className="mb-1 flex items-center justify-between text-sm">
              <span className="font-medium capitalize">{item.source.replace(/_/g, " ")}</span>
              <span className="text-muted-foreground">
                {item.leads} leads · {item.conversionRate}% converted
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-foreground/70"
                style={{
                  width: `${Math.max((item.leads / max) * 100, item.leads > 0 ? 4 : 0)}%`,
                }}
              />
            </div>
          </div>
        ))}
        {items && items.length === 0 && (
          <p className="text-sm text-muted-foreground">No lead source data yet.</p>
        )}
        {!items && <p className="text-sm text-muted-foreground">Loading…</p>}
      </div>
    </div>
  );
}
