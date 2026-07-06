"use client";

import { useEffect, useState } from "react";
import type { LeadMetrics } from "@leadbox/shared";
import { getLeadMetrics } from "@/lib/api/leads";
import { useAuthStore } from "@/stores/auth-store";

const METRIC_LABELS: Array<{ key: keyof LeadMetrics; label: string }> = [
  { key: "totalLeads", label: "Total Leads" },
  { key: "openPipeline", label: "Open Pipeline" },
  { key: "wonThisMonth", label: "Won This Month" },
  { key: "overdueFollowUps", label: "Overdue Follow-ups" },
];

/** Dashboard stat cards wired to lead metrics API. */
export function DashboardStats() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [metrics, setMetrics] = useState<LeadMetrics | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    getLeadMetrics(accessToken).then(setMetrics).catch(() => setMetrics(null));
  }, [accessToken]);

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {METRIC_LABELS.map(({ key, label }) => (
        <div key={key} className="rounded-xl border border-border bg-card p-6">
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-2 text-3xl font-bold">
            {metrics ? metrics[key] : "—"}
          </p>
        </div>
      ))}
    </div>
  );
}
