import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import {
  BILLING_PLANS,
  BillingStatus,
  getBillingPlan,
  InvoiceSummary,
  SubscriptionStatus,
  SubscriptionSummary,
  UserStatus,
} from "@leadbox/shared";
import { Subscription, SubscriptionDocument } from "../../database/schemas/subscription.schema";
import { Billing, BillingDocument } from "../../database/schemas/billing.schema";
import { User } from "../../database/schemas/user.schema";
import { ChangePlanDto, UpdateSeatsDto } from "./dto/billing.dto";

@Injectable()
export class BillingService {
  constructor(
    @InjectModel(Subscription.name) private readonly subscriptionModel: Model<Subscription>,
    @InjectModel(Billing.name) private readonly billingModel: Model<Billing>,
    @InjectModel(User.name) private readonly userModel: Model<User>,
  ) {}

  listPlans() {
    return BILLING_PLANS;
  }

  async getSubscription(organizationId: string): Promise<SubscriptionSummary> {
    const subscription = await this.ensureSubscription(organizationId);
    await this.refreshTrialStatus(subscription);
    return this.toSubscriptionSummary(subscription);
  }

  async changePlan(organizationId: string, dto: ChangePlanDto): Promise<SubscriptionSummary> {
    const plan = getBillingPlan(dto.planId);
    if (!plan) throw new BadRequestException("Unknown plan");

    const subscription = await this.ensureSubscription(organizationId);
    const seatsUsed = await this.countActiveSeats(organizationId);
    if (seatsUsed > plan.seats) {
      throw new BadRequestException(
        `Plan allows ${plan.seats} seats but ${seatsUsed} are in use. Deactivate users first.`,
      );
    }

    const now = new Date();
    const periodEnd = addDays(now, 30);

    subscription.planId = plan.id;
    subscription.planName = plan.name;
    subscription.seats = plan.seats;
    subscription.status =
      plan.id === "trial" ? SubscriptionStatus.TRIALING : SubscriptionStatus.ACTIVE;
    subscription.trialEndsAt = plan.id === "trial" ? addDays(now, 14) : undefined;
    subscription.currentPeriodStart = now;
    subscription.currentPeriodEnd = periodEnd;
    subscription.cancelledAt = undefined;
    await subscription.save();

    if (plan.priceMonthly > 0) {
      await this.createInvoice(organizationId, subscription, plan.priceMonthly, plan.name);
    }

    return this.toSubscriptionSummary(subscription);
  }

  async updateSeats(organizationId: string, dto: UpdateSeatsDto): Promise<SubscriptionSummary> {
    const subscription = await this.ensureSubscription(organizationId);
    const seatsUsed = await this.countActiveSeats(organizationId);
    if (dto.seats < seatsUsed) {
      throw new BadRequestException(
        `Cannot reduce seats below current usage (${seatsUsed}).`,
      );
    }

    const plan = getBillingPlan(subscription.planId);
    if (plan && dto.seats < plan.seats && subscription.planId !== "business") {
      // Allow custom seat bumps only on business; otherwise seats follow plan.
      // Still allow increasing above plan minimum for growth.
    }

    subscription.seats = dto.seats;
    await subscription.save();
    return this.toSubscriptionSummary(subscription);
  }

  async cancel(organizationId: string): Promise<SubscriptionSummary> {
    const subscription = await this.ensureSubscription(organizationId);
    if (subscription.status === SubscriptionStatus.CANCELLED) {
      throw new BadRequestException("Subscription already cancelled");
    }
    subscription.status = SubscriptionStatus.CANCELLED;
    subscription.cancelledAt = new Date();
    await subscription.save();
    return this.toSubscriptionSummary(subscription);
  }

  async reactivate(organizationId: string): Promise<SubscriptionSummary> {
    const subscription = await this.ensureSubscription(organizationId);
    if (subscription.status !== SubscriptionStatus.CANCELLED) {
      throw new BadRequestException("Subscription is not cancelled");
    }
    const plan = getBillingPlan(subscription.planId) ?? getBillingPlan("starter")!;
    const now = new Date();
    subscription.status = SubscriptionStatus.ACTIVE;
    subscription.planId = plan.id === "trial" ? "starter" : plan.id;
    subscription.planName = plan.id === "trial" ? "Starter" : plan.name;
    subscription.cancelledAt = undefined;
    subscription.currentPeriodStart = now;
    subscription.currentPeriodEnd = addDays(now, 30);
    await subscription.save();
    return this.toSubscriptionSummary(subscription);
  }

  async listInvoices(
    organizationId: string,
    page = 1,
    limit = 20,
  ): Promise<{ items: InvoiceSummary[]; total: number; page: number; limit: number }> {
    const filter = { organizationId };
    const [items, total] = await Promise.all([
      this.billingModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean<BillingDocument[]>(),
      this.billingModel.countDocuments(filter),
    ]);

    return {
      items: items.map(toInvoiceSummary),
      total,
      page,
      limit,
    };
  }

  async markInvoicePaid(organizationId: string, invoiceId: string): Promise<InvoiceSummary> {
    const invoice = await this.billingModel.findOne({ _id: invoiceId, organizationId });
    if (!invoice) throw new NotFoundException("Invoice not found");
    if (invoice.status === BillingStatus.PAID) {
      throw new BadRequestException("Invoice already paid");
    }

    invoice.status = BillingStatus.PAID;
    invoice.paidAt = new Date();
    await invoice.save();

    const subscription = await this.subscriptionModel.findOne({ organizationId });
    if (subscription && subscription.status === SubscriptionStatus.PAST_DUE) {
      subscription.status = SubscriptionStatus.ACTIVE;
      await subscription.save();
    }

    return toInvoiceSummary(invoice);
  }

  private async ensureSubscription(organizationId: string): Promise<SubscriptionDocument> {
    let subscription = await this.subscriptionModel.findOne({ organizationId });
    if (!subscription) {
      const now = new Date();
      subscription = await this.subscriptionModel.create({
        organizationId,
        planId: "trial",
        planName: "Free Trial",
        status: SubscriptionStatus.TRIALING,
        seats: 5,
        trialEndsAt: addDays(now, 14),
        currentPeriodStart: now,
        currentPeriodEnd: addDays(now, 14),
      });
    }
    return subscription;
  }

  private async refreshTrialStatus(subscription: SubscriptionDocument): Promise<void> {
    if (
      subscription.status === SubscriptionStatus.TRIALING &&
      subscription.trialEndsAt &&
      subscription.trialEndsAt < new Date()
    ) {
      subscription.status = SubscriptionStatus.EXPIRED;
      await subscription.save();
    }
  }

  private async countActiveSeats(organizationId: string): Promise<number> {
    return this.userModel.countDocuments({
      organizationId,
      status: { $in: [UserStatus.ACTIVE, UserStatus.INVITED] },
      deletedAt: null,
    });
  }

  private async createInvoice(
    organizationId: string,
    subscription: SubscriptionDocument,
    amount: number,
    planName: string,
  ): Promise<void> {
    const count = await this.billingModel.countDocuments({ organizationId });
    const invoiceNumber = `INV-${String(count + 1).padStart(5, "0")}`;
    await this.billingModel.create({
      organizationId,
      subscriptionId: subscription._id,
      invoiceNumber,
      amount,
      currency: "USD",
      status: BillingStatus.OPEN,
      dueDate: addDays(new Date(), 7),
      lineItems: [{ description: `${planName} — monthly`, amount, quantity: 1 }],
    });
  }

  private async toSubscriptionSummary(
    subscription: SubscriptionDocument,
  ): Promise<SubscriptionSummary> {
    const seatsUsed = await this.countActiveSeats(subscription.organizationId.toString());
    const now = new Date();
    const ms = subscription.currentPeriodEnd.getTime() - now.getTime();
    const daysUntilRenewal = Math.max(0, Math.ceil(ms / (1000 * 60 * 60 * 24)));
    const isTrialExpired =
      subscription.status === SubscriptionStatus.EXPIRED ||
      (!!subscription.trialEndsAt &&
        subscription.status === SubscriptionStatus.TRIALING &&
        subscription.trialEndsAt < now);

    return {
      id: subscription._id.toString(),
      planId: subscription.planId,
      planName: subscription.planName,
      status: subscription.status,
      seats: subscription.seats,
      seatsUsed,
      seatsAvailable: Math.max(0, subscription.seats - seatsUsed),
      trialEndsAt: subscription.trialEndsAt?.toISOString(),
      currentPeriodStart: subscription.currentPeriodStart.toISOString(),
      currentPeriodEnd: subscription.currentPeriodEnd.toISOString(),
      cancelledAt: subscription.cancelledAt?.toISOString(),
      isTrialExpired,
      daysUntilRenewal,
    };
  }
}

function toInvoiceSummary(invoice: BillingDocument): InvoiceSummary {
  return {
    id: invoice._id.toString(),
    invoiceNumber: invoice.invoiceNumber,
    amount: invoice.amount,
    currency: invoice.currency,
    status: invoice.status,
    dueDate: invoice.dueDate?.toISOString(),
    paidAt: invoice.paidAt?.toISOString(),
    lineItems: invoice.lineItems.map((i) => ({
      description: i.description,
      amount: i.amount,
      quantity: i.quantity,
    })),
    createdAt:
      (invoice as { createdAt?: Date }).createdAt?.toISOString() ?? new Date().toISOString(),
  };
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}
