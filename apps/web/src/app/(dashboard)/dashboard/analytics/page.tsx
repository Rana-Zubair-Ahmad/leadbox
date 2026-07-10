import { AnalyticsDashboard } from "@/components/analytics/analytics-dashboard";

/** Analytics & reporting — pipeline funnels, conversion rates, and trends. */
export default function AnalyticsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Analytics</h2>
        <p className="mt-2 text-muted-foreground">
          Pipeline dashboards, conversion metrics, and activity trends.
        </p>
      </div>
      <AnalyticsDashboard />
    </div>
  );
}
