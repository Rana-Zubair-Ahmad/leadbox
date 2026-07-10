import { NotFoundException } from "@nestjs/common";
import { LeadsService } from "../../src/modules/leads/leads.service";
import { LeadActivityService } from "../../src/modules/leads/services/lead-activity.service";
import { ActivityType } from "@leadbox/shared";

const ORG_ID = "507f1f77bcf86cd799439011";
const LEAD_ID = "507f1f77bcf86cd799439012";
const USER_ID = "507f1f77bcf86cd799439013";

describe("LeadsService", () => {
  const leadModel = {
    find: jest.fn(),
    findOne: jest.fn(),
    countDocuments: jest.fn(),
    create: jest.fn(),
    updateOne: jest.fn(),
  };
  const noteModel = { find: jest.fn(), create: jest.fn() };
  const activityModel = { find: jest.fn(), create: jest.fn() };
  const settingsModel = { findOne: jest.fn() };
  const userModel = { find: jest.fn(), findById: jest.fn() };
  const customerModel = { create: jest.fn() };
  const contactModel = { create: jest.fn() };
  const dealModel = { create: jest.fn() };
  const stageModel = { findOne: jest.fn() };
  const leadActivity = {
    record: jest.fn(),
  } as unknown as LeadActivityService;

  const service = new LeadsService(
    leadModel as never,
    noteModel as never,
    activityModel as never,
    settingsModel as never,
    userModel as never,
    customerModel as never,
    contactModel as never,
    dealModel as never,
    stageModel as never,
    leadActivity,
  );

  beforeEach(() => jest.clearAllMocks());

  it("creates a lead and records LEAD_CREATED activity", async () => {
    settingsModel.findOne.mockReturnValue({
      lean: jest.fn().mockResolvedValue({
        leadDefaults: { pipelineId: "pipe-1", stageId: "stage-1", source: "manual" },
      }),
    });
    leadModel.create.mockResolvedValue({
      _id: LEAD_ID,
      firstName: "Test",
      source: "manual",
      organizationId: ORG_ID,
    });
    leadModel.findOne.mockReturnValue({
      lean: jest.fn().mockResolvedValue({
        _id: LEAD_ID,
        firstName: "Test",
        source: "manual",
        status: "new",
        priority: "medium",
        score: 0,
        currency: "USD",
        tags: [],
        organizationId: ORG_ID,
      }),
    });
    userModel.find.mockReturnValue({ lean: jest.fn().mockResolvedValue([]) });

    await service.create(ORG_ID, { firstName: "Test" }, USER_ID);

    expect(leadActivity.record).toHaveBeenCalledWith(
      expect.objectContaining({ type: ActivityType.LEAD_CREATED }),
    );
  });

  it("throws when lead not found", async () => {
    leadModel.findOne.mockReturnValue({
      lean: jest.fn().mockResolvedValue(null),
    });

    await expect(service.getById(ORG_ID, LEAD_ID)).rejects.toThrow(NotFoundException);
  });
});
