"use client";

import { useEffect, useState } from "react";
import type { AnalyticsOverview } from "@leadbox/shared";
import { getAnalyticsOverview } from "@/lib/api/analytics";
import { useAuthStore } from "@/stores/auth-store";

/** KPI strip for the analytics overview. */
export function AnalyticsOverviewCards() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [metrics, setMetrics] = useState<AnalyticsOverview | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    getAnalyticsOverview(accessToken)
      .then(setMetrics)
      .catch(() => setMetrics(null));
  }, [accessToken]);

  const cards = [
    { label: "Total Leads", value: metrics?.totalLeads ?? "—" },
    { label: "Lead Conversion", value: metrics != null ? `${metrics.leadConversionRate}%` : "—" },
    { label: "Open Deals", value: metrics?.openDeals ?? "—" },
    { label: "Deal Win Rate", value: metrics != null ? `${metrics.dealWinRate}%` : "—" },
    {
      label: "Open Pipeline Value",
      value: metrics != null ? `$${metrics.openPipelineValue.toLocaleString()}` : "—",
    },
    {
      label: "Won This Month",
      value: metrics != null ? `$${metrics.wonValueThisMonth.toLocaleString()}` : "—",
    },
    { label: "Customers", value: metrics?.totalCustomers ?? "—" },
    { label: "Won Deals", value: metrics?.wonDeals ?? "—" },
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
