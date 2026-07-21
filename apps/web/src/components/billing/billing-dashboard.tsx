"use client";

import { useEffect, useState } from "react";
import type { BillingPlan, InvoiceSummary, SubscriptionSummary } from "@leadbox/shared";
import { CanAccess } from "@/components/auth/can-access";
import { Button } from "@/components/ui/button";
import {
  cancelSubscription,
  changePlan,
  getSubscription,
  listBillingPlans,
  listInvoices,
  payInvoice,
  reactivateSubscription,
} from "@/lib/api/billing";
import { useAuthStore } from "@/stores/auth-store";

/** Billing hub — plans, subscription status, invoices. */
export function BillingDashboard() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [plans, setPlans] = useState<BillingPlan[]>([]);
  const [subscription, setSubscription] = useState<SubscriptionSummary | null>(null);
  const [invoices, setInvoices] = useState<InvoiceSummary[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const reload = async () => {
    if (!accessToken) return;
    const [p, s, inv] = await Promise.all([
      listBillingPlans(accessToken),
      getSubscription(accessToken),
      listInvoices(accessToken),
    ]);
    setPlans(p);
    setSubscription(s);
    setInvoices(inv.items);
  };

  useEffect(() => {
    if (!accessToken) return;
    reload().catch(() => setError("Failed to load billing"));
  }, [accessToken]);

  const run = async (fn: () => Promise<unknown>) => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      await fn();
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <CanAccess
      permission="billing:read"
      fallback={
        <p className="text-muted-foreground">
          You need <code className="text-sm">billing:read</code> to view billing.
        </p>
      }
    >
      <div className="space-y-8">
        {error && <p className="text-sm text-destructive">{error}</p>}

        {subscription && (
          <div className="rounded-xl border border-border bg-card p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold">{subscription.planName}</h3>
                <p className="mt-1 text-sm text-muted-foreground capitalize">
                  Status: {subscription.status.replace(/_/g, " ")}
                  {subscription.isTrialExpired ? " · trial expired" : ""}
                </p>
                <p className="mt-2 text-sm">
                  Seats {subscription.seatsUsed}/{subscription.seats} · renews in{" "}
                  {subscription.daysUntilRenewal} days
                </p>
              </div>
              <CanAccess permission="billing:write">
                <div className="flex gap-2">
                  {subscription.status === "cancelled" ? (
                    <Button
                      disabled={loading}
                      onClick={() => run(() => reactivateSubscription(accessToken!))}
                    >
                      Reactivate
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      disabled={loading}
                      onClick={() => run(() => cancelSubscription(accessToken!))}
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              </CanAccess>
            </div>
          </div>
        )}

        <div>
          <h3 className="text-lg font-semibold">Plans</h3>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {plans.map((plan) => {
              const active = subscription?.planId === plan.id;
              return (
                <div
                  key={plan.id}
                  className={`rounded-xl border p-5 ${
                    active ? "border-foreground" : "border-border"
                  }`}
                >
                  <p className="font-semibold">{plan.name}</p>
                  <p className="mt-1 text-2xl font-bold">
                    ${plan.priceMonthly}
                    <span className="text-sm font-normal text-muted-foreground">/mo</span>
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">{plan.seats} seats</p>
                  <ul className="mt-3 space-y-1 text-xs text-muted-foreground">
                    {plan.features.map((f) => (
                      <li key={f}>· {f}</li>
                    ))}
                  </ul>
                  <CanAccess permission="billing:write">
                    <Button
                      className="mt-4 w-full"
                      variant={active ? "outline" : "default"}
                      disabled={loading || active}
                      onClick={() => run(() => changePlan(accessToken!, plan.id))}
                    >
                      {active ? "Current plan" : "Select"}
                    </Button>
                  </CanAccess>
                </div>
              );
            })}
          </div>
        </div>

        <div>
          <h3 className="text-lg font-semibold">Invoices</h3>
          <div className="mt-4 space-y-2">
            {invoices.length === 0 && (
              <p className="text-sm text-muted-foreground">No invoices yet.</p>
            )}
            {invoices.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border px-4 py-3"
              >
                <div>
                  <p className="font-medium">{inv.invoiceNumber}</p>
                  <p className="text-sm text-muted-foreground capitalize">
                    {inv.status} · ${inv.amount} {inv.currency}
                  </p>
                </div>
                {inv.status === "open" && (
                  <CanAccess permission="billing:write">
                    <Button
                      size="sm"
                      disabled={loading}
                      onClick={() => run(() => payInvoice(accessToken!, inv.id))}
                    >
                      Mark paid
                    </Button>
                  </CanAccess>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </CanAccess>
  );
}
