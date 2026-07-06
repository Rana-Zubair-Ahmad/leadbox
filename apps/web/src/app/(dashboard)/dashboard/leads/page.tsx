import { LeadsBoard } from "@/components/leads/leads-board";

/** Leads page with pipeline Kanban board. */
export default function LeadsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Leads</h2>
        <p className="mt-2 text-muted-foreground">
          Manage your sales pipeline. Drag leads between stages.
        </p>
      </div>
      <LeadsBoard />
    </div>
  );
}
