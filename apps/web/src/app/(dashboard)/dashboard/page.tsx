import { DashboardStats } from "@/components/leads/dashboard-stats";
import { DealStats } from "@/components/deals/deal-stats";
import { TaskStats } from "@/components/tasks/task-stats";

/** Dashboard home with live lead, deal, and task metrics. */
export default function DashboardPage() {
  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold">Welcome to LeadBox</h2>
        <p className="mt-2 text-muted-foreground">
          Your CRM dashboard — track leads, deals, tasks, and follow-ups.
        </p>
      </div>
      <div className="space-y-3">
        <h3 className="text-lg font-semibold">Leads</h3>
        <DashboardStats />
      </div>
      <div className="space-y-3">
        <h3 className="text-lg font-semibold">Deals</h3>
        <DealStats />
      </div>
      <div className="space-y-3">
        <h3 className="text-lg font-semibold">Tasks</h3>
        <TaskStats />
      </div>
    </div>
  );
}
