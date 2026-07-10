"use client";

import { useCallback, useEffect, useState } from "react";
import type { CustomerSummary } from "@leadbox/shared";
import { CanAccess } from "@/components/auth/can-access";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CreateCustomerDialog } from "@/components/customers/create-customer-dialog";
import { CustomerDetailPanel } from "@/components/customers/customer-detail-panel";
import { listCustomers } from "@/lib/api/customers";
import { useAuthStore } from "@/stores/auth-store";
import { cn } from "@/lib/utils";

/** Customers list with search and detail panel. */
export function CustomersList() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const load = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const params: Record<string, string> = {};
      if (search.trim()) params.search = search.trim();
      const data = await listCustomers(accessToken, params);
      setCustomers(data.items);
      setSelectedId((current) => current ?? data.items[0]?.id ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load customers");
    } finally {
      setLoading(false);
    }
  }, [accessToken, search]);

  useEffect(() => {
    const timer = setTimeout(load, 300);
    return () => clearTimeout(timer);
  }, [load]);

  const selected = customers.find((c) => c.id === selectedId) ?? null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Input
          placeholder="Search customers…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-xs"
        />
        <CanAccess permission="customers:write">
          <Button onClick={() => setShowCreate(true)}>New customer</Button>
        </CanAccess>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}
      {loading && <p className="text-sm text-muted-foreground">Loading customers…</p>}

      <div className="flex min-h-[520px] overflow-hidden rounded-lg border border-border bg-card">
        <div className="w-full max-w-sm border-r border-border overflow-y-auto">
          {customers.length === 0 && !loading ? (
            <p className="p-4 text-sm text-muted-foreground">No customers yet.</p>
          ) : (
            <ul className="divide-y divide-border">
              {customers.map((customer) => (
                <li key={customer.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(customer.id)}
                    className={cn(
                      "flex w-full flex-col gap-1 px-4 py-3 text-left transition-colors hover:bg-muted/50",
                      selectedId === customer.id && "bg-muted",
                    )}
                  >
                    <span className="truncate font-medium">{customer.name}</span>
                    {customer.email && (
                      <span className="truncate text-xs text-muted-foreground">{customer.email}</span>
                    )}
                    <span className="text-xs text-muted-foreground">
                      {customer.contactCount ?? 0} contact{(customer.contactCount ?? 0) === 1 ? "" : "s"}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <CustomerDetailPanel customer={selected} onUpdated={load} />
      </div>

      {showCreate && (
        <CreateCustomerDialog
          onCreated={load}
          onClose={() => setShowCreate(false)}
        />
      )}
    </div>
  );
}
