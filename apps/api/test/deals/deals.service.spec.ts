import { NotFoundException } from "@nestjs/common";
import { DealsService } from "../../src/modules/deals/deals.service";
import { DealActivityService } from "../../src/modules/deals/services/deal-activity.service";
import { ActivityType, DealStatus } from "@leadbox/shared";

const ORG_ID = "507f1f77bcf86cd799439011";
const DEAL_ID = "507f1f77bcf86cd799439012";
const CUSTOMER_ID = "507f1f77bcf86cd799439013";
const PIPELINE_ID = "507f1f77bcf86cd799439014";
const STAGE_ID = "507f1f77bcf86cd799439015";
const USER_ID = "507f1f77bcf86cd799439016";

describe("DealsService", () => {
  const dealModel = {
    find: jest.fn(),
    findOne: jest.fn(),
    countDocuments: jest.fn(),
    create: jest.fn(),
    updateOne: jest.fn(),
    aggregate: jest.fn(),
  };
  const customerModel = { find: jest.fn(), findOne: jest.fn(), updateOne: jest.fn() };
  const pipelineModel = { findOne: jest.fn() };
  const stageModel = { findOne: jest.fn(), find: jest.fn() };
  const userModel = { find: jest.fn() };
  const dealActivity = { record: jest.fn() } as unknown as DealActivityService;

  const service = new DealsService(
    dealModel as never,
    customerModel as never,
    pipelineModel as never,
    stageModel as never,
    userModel as never,
    dealActivity,
  );

  beforeEach(() => jest.clearAllMocks());

  it("creates a deal and records DEAL_CREATED activity", async () => {
    customerModel.findOne.mockResolvedValue({ _id: CUSTOMER_ID, name: "Acme" });
    stageModel.findOne.mockResolvedValue({ _id: STAGE_ID, probability: 25 });
    dealModel.create.mockResolvedValue({
      _id: DEAL_ID,
      title: "Big deal",
      value: 5000,
      organizationId: ORG_ID,
    });
    dealModel.findOne.mockReturnValue({
      lean: jest.fn().mockResolvedValue({
        _id: DEAL_ID,
        customerId: CUSTOMER_ID,
        pipelineId: PIPELINE_ID,
        stageId: STAGE_ID,
        title: "Big deal",
        value: 5000,
        currency: "USD",
        status: DealStatus.OPEN,
        probability: 25,
        organizationId: ORG_ID,
      }),
    });
    customerModel.find.mockReturnValue({ lean: jest.fn().mockResolvedValue([{ _id: CUSTOMER_ID, name: "Acme" }]) });
    userModel.find.mockReturnValue({ lean: jest.fn().mockResolvedValue([]) });

    await service.create(
      ORG_ID,
      {
        customerId: CUSTOMER_ID,
        pipelineId: PIPELINE_ID,
        stageId: STAGE_ID,
        title: "Big deal",
        value: 5000,
      },
      USER_ID,
    );

    expect(dealActivity.record).toHaveBeenCalledWith(
      expect.objectContaining({ type: ActivityType.DEAL_CREATED }),
    );
  });

  it("throws when deal not found", async () => {
    dealModel.findOne.mockReturnValue({
      lean: jest.fn().mockResolvedValue(null),
    });

    await expect(service.getById(ORG_ID, DEAL_ID)).rejects.toBeInstanceOf(NotFoundException);
  });
});
