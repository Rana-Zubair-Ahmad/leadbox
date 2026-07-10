"use client";

import { useEffect, useState } from "react";
import type { ConversionMetrics } from "@leadbox/shared";
import { getConversionMetrics } from "@/lib/api/analytics";
import { useAuthStore } from "@/stores/auth-store";

/** Conversion rates and average cycle times. */
export function ConversionPanel() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [metrics, setMetrics] = useState<ConversionMetrics | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    getConversionMetrics(accessToken)
      .then(setMetrics)
      .catch(() => setMetrics(null));
  }, [accessToken]);

  const rows = [
    {
      label: "Lead → Customer",
      value: metrics != null ? `${metrics.leadToCustomerRate}%` : "—",
      detail:
        metrics != null
          ? `${metrics.convertedLeads} of ${metrics.totalLeads} leads`
          : undefined,
    },
    {
      label: "Lead → Deal",
      value: metrics != null ? `${metrics.leadToDealRate}%` : "—",
      detail:
        metrics != null
          ? `${metrics.leadsWithDeals} of ${metrics.totalLeads} leads`
          : undefined,
    },
    {
      label: "Deal Win Rate",
      value: metrics != null ? `${metrics.dealWinRate}%` : "—",
      detail:
        metrics != null
          ? `${metrics.wonDeals} won · ${metrics.lostDeals} lost`
          : undefined,
    },
    {
      label: "Avg Days to Convert",
      value: metrics?.avgDaysToConvert != null ? String(metrics.avgDaysToConvert) : "—",
    },
    {
      label: "Avg Days to Close",
      value: metrics?.avgDaysToClose != null ? String(metrics.avgDaysToClose) : "—",
    },
  ];

  return (
    <div className="rounded-xl border border-border bg-card p-6">
      <h3 className="text-lg font-semibold">Conversion</h3>
      <div className="mt-4 space-y-4">
        {rows.map(({ label, value, detail }) => (
          <div key={label} className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium">{label}</p>
              {detail && <p className="text-xs text-muted-foreground">{detail}</p>}
            </div>
            <p className="text-xl font-bold tabular-nums">{value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
