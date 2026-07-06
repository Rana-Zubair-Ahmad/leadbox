import { DashboardStats } from "@/components/leads/dashboard-stats";

/** Dashboard home with live lead metrics. */
export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Welcome to LeadBox</h2>
        <p className="mt-2 text-muted-foreground">
          Your CRM dashboard — track leads, pipeline, and follow-ups.
        </p>
      </div>
      <DashboardStats />
    </div>
  );
}
