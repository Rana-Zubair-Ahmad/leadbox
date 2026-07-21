import { BillingDashboard } from "@/components/billing/billing-dashboard";

export default function BillingPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Billing</h2>
        <p className="mt-2 text-muted-foreground">
          Manage your plan, seats, and invoices.
        </p>
      </div>
      <BillingDashboard />
    </div>
  );
}
