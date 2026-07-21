import { BadRequestException, NotFoundException } from "@nestjs/common";
import { BillingService } from "../../src/modules/billing/billing.service";
import { BillingStatus, SubscriptionStatus } from "@leadbox/shared";

const ORG_ID = "507f1f77bcf86cd799439011";
const SUB_ID = "507f1f77bcf86cd799439012";
const INV_ID = "507f1f77bcf86cd799439013";

describe("BillingService", () => {
  const subscriptionModel = {
    findOne: jest.fn(),
    create: jest.fn(),
  };
  const billingModel = {
    countDocuments: jest.fn(),
    create: jest.fn(),
    find: jest.fn(),
    findOne: jest.fn(),
  };
  const userModel = { countDocuments: jest.fn() };

  const service = new BillingService(
    subscriptionModel as never,
    billingModel as never,
    userModel as never,
  );

  beforeEach(() => jest.clearAllMocks());

  it("lists built-in plans", () => {
    const plans = service.listPlans();
    expect(plans.length).toBeGreaterThanOrEqual(3);
    expect(plans.some((p) => p.id === "starter")).toBe(true);
  });

  it("changes plan and creates an invoice for paid plans", async () => {
    const subscription = {
      _id: SUB_ID,
      organizationId: ORG_ID,
      planId: "trial",
      planName: "Free Trial",
      status: SubscriptionStatus.TRIALING,
      seats: 5,
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(),
      save: jest.fn().mockResolvedValue(undefined),
    };
    subscriptionModel.findOne.mockResolvedValue(subscription);
    userModel.countDocuments.mockResolvedValue(1);
    billingModel.countDocuments.mockResolvedValue(0);
    billingModel.create.mockResolvedValue({});

    const result = await service.changePlan(ORG_ID, { planId: "starter" });

    expect(subscription.planId).toBe("starter");
    expect(subscription.status).toBe(SubscriptionStatus.ACTIVE);
    expect(billingModel.create).toHaveBeenCalled();
    expect(result.planId).toBe("starter");
  });

  it("rejects seat reduction below usage", async () => {
    subscriptionModel.findOne.mockResolvedValue({
      _id: SUB_ID,
      organizationId: ORG_ID,
      seats: 10,
      save: jest.fn(),
    });
    userModel.countDocuments.mockResolvedValue(5);

    await expect(service.updateSeats(ORG_ID, { seats: 2 })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it("marks invoice paid", async () => {
    const invoice = {
      _id: INV_ID,
      status: BillingStatus.OPEN,
      invoiceNumber: "INV-00001",
      amount: 29,
      currency: "USD",
      lineItems: [],
      save: jest.fn().mockResolvedValue(undefined),
    };
    billingModel.findOne.mockResolvedValue(invoice);
    subscriptionModel.findOne.mockResolvedValue({
      status: SubscriptionStatus.PAST_DUE,
      save: jest.fn(),
    });

    const result = await service.markInvoicePaid(ORG_ID, INV_ID);
    expect(result.status).toBe(BillingStatus.PAID);
  });

  it("throws when invoice missing", async () => {
    billingModel.findOne.mockResolvedValue(null);
    await expect(service.markInvoicePaid(ORG_ID, INV_ID)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
