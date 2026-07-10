"use client";

import { useEffect, useState } from "react";
import type { AnalyticsTrends } from "@leadbox/shared";
import { getAnalyticsTrends } from "@/lib/api/analytics";
import { useAuthStore } from "@/stores/auth-store";

/** Simple stacked/daily sparkline-style trend bars for the last 30 days. */
export function TrendsChart() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [trends, setTrends] = useState<AnalyticsTrends | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    getAnalyticsTrends(accessToken, 30)
      .then(setTrends)
      .catch(() => setTrends(null));
  }, [accessToken]);

  const points = trends?.points ?? [];
  const max = Math.max(
    ...points.map(
      (p) => p.leadsCreated + p.leadsConverted + p.dealsWon + p.dealsLost,
    ),
    1,
  );

  const totals = points.reduce(
    (acc, p) => ({
      created: acc.created + p.leadsCreated,
      converted: acc.converted + p.leadsConverted,
      won: acc.won + p.dealsWon,
      lost: acc.lost + p.dealsLost,
    }),
    { created: 0, converted: 0, won: 0, lost: 0 },
  );

  return (
    <div className="rounded-xl border border-border bg-card p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h3 className="text-lg font-semibold">30-Day Trends</h3>
        <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
          <Legend color="#0f766e" label={`Created ${totals.created}`} />
          <Legend color="#2563eb" label={`Converted ${totals.converted}`} />
          <Legend color="#16a34a" label={`Won ${totals.won}`} />
          <Legend color="#dc2626" label={`Lost ${totals.lost}`} />
        </div>
      </div>
      <div className="mt-6 flex h-40 items-end gap-px overflow-hidden">
        {points.map((point) => {
          const height =
            ((point.leadsCreated +
              point.leadsConverted +
              point.dealsWon +
              point.dealsLost) /
              max) *
            100;
          return (
            <div
              key={point.date}
              title={`${point.date}: ${point.leadsCreated} created, ${point.leadsConverted} converted, ${point.dealsWon} won, ${point.dealsLost} lost`}
              className="group relative flex min-w-0 flex-1 flex-col justify-end"
            >
              <div
                className="flex w-full flex-col justify-end overflow-hidden rounded-t-sm"
                style={{ height: `${Math.max(height, point.leadsCreated || point.dealsWon || point.dealsLost || point.leadsConverted ? 6 : 2)}%` }}
              >
                {point.dealsLost > 0 && (
                  <div className="bg-[#dc2626]" style={{ flex: point.dealsLost }} />
                )}
                {point.dealsWon > 0 && (
                  <div className="bg-[#16a34a]" style={{ flex: point.dealsWon }} />
                )}
                {point.leadsConverted > 0 && (
                  <div className="bg-[#2563eb]" style={{ flex: point.leadsConverted }} />
                )}
                {point.leadsCreated > 0 && (
                  <div className="bg-[#0f766e]" style={{ flex: point.leadsCreated }} />
                )}
                {!(
                  point.leadsCreated ||
                  point.leadsConverted ||
                  point.dealsWon ||
                  point.dealsLost
                ) && <div className="h-full bg-muted" />}
              </div>
            </div>
          );
        })}
        {!trends && (
          <p className="text-sm text-muted-foreground">Loading trends…</p>
        )}
      </div>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
      {label}
    </span>
  );
}
