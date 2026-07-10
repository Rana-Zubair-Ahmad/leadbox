"use client";

import { useEffect, useState } from "react";
import type { TaskMetrics } from "@leadbox/shared";
import { getTaskMetrics } from "@/lib/api/tasks";
import { useAuthStore } from "@/stores/auth-store";

/** Live task metrics cards for the dashboard. */
export function TaskStats() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [metrics, setMetrics] = useState<TaskMetrics | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    getTaskMetrics(accessToken)
      .then(setMetrics)
      .catch(() => setMetrics(null));
  }, [accessToken]);

  const cards = [
    { label: "Open Tasks", value: metrics?.openTasks ?? "—" },
    { label: "Overdue", value: metrics?.overdueTasks ?? "—" },
    { label: "Due Today", value: metrics?.dueToday ?? "—" },
    { label: "Done This Week", value: metrics?.completedThisWeek ?? "—" },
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
