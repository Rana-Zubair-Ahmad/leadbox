import type { BillingStatus, SubscriptionStatus } from "../enums";

/** Catalog plan available for purchase / trial. */
export interface BillingPlan {
  id: string;
  name: string;
  description: string;
  priceMonthly: number;
  currency: string;
  seats: number;
  features: string[];
}

/** Organization subscription summary for billing UI. */
export interface SubscriptionSummary {
  id: string;
  planId: string;
  planName: string;
  status: SubscriptionStatus;
  seats: number;
  seatsUsed: number;
  seatsAvailable: number;
  trialEndsAt?: string;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  cancelledAt?: string;
  isTrialExpired: boolean;
  daysUntilRenewal: number;
}

/** Invoice summary. */
export interface InvoiceSummary {
  id: string;
  invoiceNumber: string;
  amount: number;
  currency: string;
  status: BillingStatus;
  dueDate?: string;
  paidAt?: string;
  lineItems: Array<{ description: string; amount: number; quantity: number }>;
  createdAt: string;
}

/** Built-in SaaS plans. */
export const BILLING_PLANS: readonly BillingPlan[] = [
  {
    id: "trial",
    name: "Free Trial",
    description: "14-day trial with core CRM features",
    priceMonthly: 0,
    currency: "USD",
    seats: 5,
    features: ["Leads & pipeline", "WhatsApp inbox", "Tasks & reminders", "Basic analytics"],
  },
  {
    id: "starter",
    name: "Starter",
    description: "For small teams getting started",
    priceMonthly: 29,
    currency: "USD",
    seats: 10,
    features: ["Everything in Trial", "Customers & deals", "Message templates", "Email support"],
  },
  {
    id: "growth",
    name: "Growth",
    description: "For growing sales teams",
    priceMonthly: 79,
    currency: "USD",
    seats: 25,
    features: ["Everything in Starter", "Advanced analytics", "Audit logs", "Priority support"],
  },
  {
    id: "business",
    name: "Business",
    description: "For larger organizations",
    priceMonthly: 199,
    currency: "USD",
    seats: 100,
    features: ["Everything in Growth", "Custom roles", "File attachments", "Dedicated onboarding"],
  },
] as const;

export function getBillingPlan(planId: string): BillingPlan | undefined {
  return BILLING_PLANS.find((p) => p.id === planId);
}
