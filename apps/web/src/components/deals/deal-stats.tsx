"use client";

import { useEffect, useState } from "react";
import type { DealMetrics } from "@leadbox/shared";
import { getDealMetrics } from "@/lib/api/deals";
import { useAuthStore } from "@/stores/auth-store";

/** Live deal metrics cards for the dashboard. */
export function DealStats() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [metrics, setMetrics] = useState<DealMetrics | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    getDealMetrics(accessToken)
      .then(setMetrics)
      .catch(() => setMetrics(null));
  }, [accessToken]);

  const cards = [
    { label: "Total Deals", value: metrics?.totalDeals ?? "—" },
    { label: "Open Pipeline", value: metrics?.openPipeline ?? "—" },
    { label: "Won This Month", value: metrics?.wonThisMonth ?? "—" },
    {
      label: "Open Value",
      value: metrics != null ? `$${metrics.openValue.toLocaleString()}` : "—",
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map(({ label, value }) => (
        <div key={label} className="rounded-xl border border-border bg-card p-6">
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-2 text-3xl font-bold">{value}</p>
        </div>
      ))}
    </div>
  );
}
