/** Dashboard home — placeholder until M6 (Lead Management). */
export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Welcome to LeadBox</h2>
        <p className="mt-2 text-muted-foreground">
          Your CRM dashboard will appear here. Milestone 1 provides the layout shell only.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {["Total Leads", "Open Pipeline", "Won This Month", "Overdue Follow-ups"].map((label) => (
          <div key={label} className="rounded-xl border border-border bg-card p-6">
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="mt-2 text-3xl font-bold">—</p>
          </div>
        ))}
      </div>
    </div>
  );
}
