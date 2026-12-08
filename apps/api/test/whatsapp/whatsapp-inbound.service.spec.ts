import { WhatsAppInboundService } from "../../src/modules/whatsapp/services/whatsapp-inbound.service";
import { LeadActivityService } from "../../src/modules/leads/services/lead-activity.service";
import { LeadScoringQueue } from "../../src/modules/ai/lead-scoring.queue";
import {
  ActivityType,
  IntegrationProvider,
  LeadSource,
  MessageDirection,
  MessageStatus,
} from "@leadbox/shared";

const ORG_ID = "507f1f77bcf86cd799439011";

describe("WhatsAppInboundService", () => {
  const integrationModel = { findOne: jest.fn(), updateOne: jest.fn() };
  const leadModel = { findOne: jest.fn(), create: jest.fn(), updateOne: jest.fn() };
  const messageModel = { findOne: jest.fn(), create: jest.fn() };
  const settingsModel = { findOne: jest.fn() };
  const leadActivity = { record: jest.fn() } as unknown as LeadActivityService;
  const leadScoring = { enqueue: jest.fn() } as unknown as LeadScoringQueue;

  const service = new WhatsAppInboundService(
    integrationModel as never,
    leadModel as never,
    messageModel as never,
    settingsModel as never,
    leadActivity,
    leadScoring,
  );

  beforeEach(() => jest.clearAllMocks());

  it("finds organization by phone number id", async () => {
    integrationModel.findOne.mockReturnValue({
      select: jest.fn().mockReturnValue({
        lean: jest.fn().mockResolvedValue({ organizationId: ORG_ID }),
      }),
    });

    const orgId = await service.findOrganizationByPhoneNumberId("phone-123");
    expect(orgId).toBe(ORG_ID);
    expect(integrationModel.findOne).toHaveBeenCalledWith({
      provider: IntegrationProvider.WHATSAPP,
      isActive: true,
      "credentials.phoneNumberId": "phone-123",
    });
  });

  it("creates a lead and stores inbound message for new contact", async () => {
    messageModel.findOne.mockResolvedValue(null);
    leadModel.findOne.mockReturnValue({
      lean: jest.fn().mockResolvedValue(null),
    });
    settingsModel.findOne.mockReturnValue({
      lean: jest.fn().mockResolvedValue({
        leadDefaults: { pipelineId: "pipe-1", stageId: "stage-1" },
      }),
    });
    leadModel.create.mockResolvedValue({
      _id: "lead-1",
      firstName: "Ahmed",
      phone: "+923001234567",
    });
    messageModel.create.mockResolvedValue({
      _id: "msg-1",
      leadId: "lead-1",
      direction: MessageDirection.INBOUND,
      status: MessageStatus.DELIVERED,
      from: "+923001234567",
      to: "+923009876543",
      body: "Hello",
      createdAt: new Date(),
    });

    const result = await service.processInbound({
      organizationId: ORG_ID,
      from: "+923001234567",
      to: "+923009876543",
      body: "Hello",
      contactName: "Ahmed Khan",
      externalId: "wamid-1",
    });

    expect(leadModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: ORG_ID,
        source: LeadSource.WHATSAPP,
        firstName: "Ahmed",
        lastName: "Khan",
      }),
    );
    expect(leadActivity.record).toHaveBeenCalledWith(
      expect.objectContaining({ type: ActivityType.LEAD_CREATED }),
    );
    expect(leadActivity.record).toHaveBeenCalledWith(
      expect.objectContaining({ type: ActivityType.MESSAGE_RECEIVED }),
    );
    expect(leadScoring.enqueue).toHaveBeenCalledWith(ORG_ID, "lead-1");
    expect(result._id).toBe("msg-1");
  });

  it("skips duplicate messages by external id", async () => {
    const existing = { _id: "msg-existing" };
    messageModel.findOne.mockResolvedValue(existing);

    const result = await service.processInbound({
      organizationId: ORG_ID,
      from: "+923001234567",
      to: "+923009876543",
      body: "Hello again",
      externalId: "wamid-dup",
    });

    expect(result).toBe(existing);
    expect(leadModel.create).not.toHaveBeenCalled();
    expect(leadScoring.enqueue).not.toHaveBeenCalled();
  });
});
