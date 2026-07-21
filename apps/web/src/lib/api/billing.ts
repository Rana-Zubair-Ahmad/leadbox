import type {
  BillingPlan,
  InvoiceSummary,
  SubscriptionSummary,
} from "@leadbox/shared";
import { apiFetch } from "./client";

export function listBillingPlans(accessToken: string): Promise<BillingPlan[]> {
  return apiFetch<BillingPlan[]>("/billing/plans", accessToken);
}

export function getSubscription(accessToken: string): Promise<SubscriptionSummary> {
  return apiFetch<SubscriptionSummary>("/billing/subscription", accessToken);
}

export function changePlan(
  accessToken: string,
  planId: string,
): Promise<SubscriptionSummary> {
  return apiFetch<SubscriptionSummary>("/billing/subscription/plan", accessToken, {
    method: "PATCH",
    body: JSON.stringify({ planId }),
  });
}

export function updateSeats(
  accessToken: string,
  seats: number,
): Promise<SubscriptionSummary> {
  return apiFetch<SubscriptionSummary>("/billing/subscription/seats", accessToken, {
    method: "PATCH",
    body: JSON.stringify({ seats }),
  });
}

export function cancelSubscription(accessToken: string): Promise<SubscriptionSummary> {
  return apiFetch<SubscriptionSummary>("/billing/subscription/cancel", accessToken, {
    method: "POST",
  });
}

export function reactivateSubscription(accessToken: string): Promise<SubscriptionSummary> {
  return apiFetch<SubscriptionSummary>("/billing/subscription/reactivate", accessToken, {
    method: "POST",
  });
}

export function listInvoices(
  accessToken: string,
): Promise<{ items: InvoiceSummary[]; total: number }> {
  return apiFetch("/billing/invoices", accessToken);
}

export function payInvoice(accessToken: string, id: string): Promise<InvoiceSummary> {
  return apiFetch<InvoiceSummary>(`/billing/invoices/${id}/pay`, accessToken, {
    method: "POST",
  });
}
