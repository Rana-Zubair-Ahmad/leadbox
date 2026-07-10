import { CustomersList } from "@/components/customers/customers-list";

/** Customers page — Milestone 8. */
export default function CustomersPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Customers</h2>
        <p className="mt-2 text-muted-foreground">
          Manage customer accounts and contacts. Convert leads to start tracking lifetime value.
        </p>
      </div>
      <CustomersList />
    </div>
  );
}
