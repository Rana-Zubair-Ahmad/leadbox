"use client";

import { useState } from "react";
import { CanAccess } from "@/components/auth/can-access";
import { AnalyticsOverviewCards } from "./analytics-overview-cards";
import { ConversionPanel } from "./conversion-panel";
import { FunnelChart } from "./funnel-chart";
import { LostReasonsPanel } from "./lost-reasons-panel";
import { SourceBreakdown } from "./source-breakdown";
import { TrendsChart } from "./trends-chart";

/** Analytics dashboard hub — KPIs, funnel, conversion, sources, trends. */
export function AnalyticsDashboard() {
  const [entity, setEntity] = useState<"leads" | "deals">("leads");

  return (
    <CanAccess
      permission="reports:read"
      fallback={
        <p className="text-muted-foreground">
          You need the <code className="text-sm">reports:read</code> permission to view analytics.
        </p>
      }
    >
      <div className="space-y-8">
        <AnalyticsOverviewCards />
        <TrendsChart />
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setEntity("leads")}
            className={`rounded-md px-3 py-1.5 text-sm ${
              entity === "leads"
                ? "bg-foreground text-background"
                : "border border-border text-muted-foreground"
            }`}
          >
            Lead funnel
          </button>
          <button
            type="button"
            onClick={() => setEntity("deals")}
            className={`rounded-md px-3 py-1.5 text-sm ${
              entity === "deals"
                ? "bg-foreground text-background"
                : "border border-border text-muted-foreground"
            }`}
          >
            Deal funnel
          </button>
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <FunnelChart entity={entity} />
          <ConversionPanel />
          <SourceBreakdown />
          <LostReasonsPanel />
        </div>
      </div>
    </CanAccess>
  );
}
