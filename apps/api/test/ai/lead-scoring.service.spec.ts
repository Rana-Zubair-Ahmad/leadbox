import { ActivityType, IntentLabel, IntentSource, MessageDirection } from "@leadbox/shared";
import { NotFoundException } from "@nestjs/common";
import { UnrecoverableError } from "bullmq";
import { IntentClassificationError, IntentClassifier } from "../../src/modules/ai/intent/intent.types";
import { LeadScoringProcessor } from "../../src/modules/ai/lead-scoring.processor";
import { LeadScoringService } from "../../src/modules/ai/lead-scoring.service";
import { LeadActivityService } from "../../src/modules/leads/services/lead-activity.service";

const ORG = "507f1f77bcf86cd799439011";
const LEAD = "507f1f77bcf86cd799439012";

interface QueryChain {
  select: jest.Mock;
  sort: jest.Mock;
  limit: jest.Mock;
  lean: jest.Mock;
}

function chain<T>(value: T): QueryChain {
  const q: QueryChain = {
    select: jest.fn(() => q),
    sort: jest.fn(() => q),
    limit: jest.fn(() => q),
    lean: jest.fn().mockResolvedValue(value),
  };
  return q;
}

describe("LeadScoringService", () => {
  const leadModel = { findOne: jest.fn(), updateOne: jest.fn() };
  const messageModel = { find: jest.fn() };
  const extractionModel = { findOne: jest.fn() };
  const leadActivity = { record: jest.fn() } as unknown as LeadActivityService;
  const classifier: IntentClassifier = {
    name: "claude-opus-5-5",
    classify: jest.fn().mockResolvedValue({
      prediction: {
        label: IntentLabel.WARM,
        score: 60,
        reason: "Asked for the price.",
        nextAction: "Send the price list.",
        language: "english",
        signals: ["how much"],
      },
      usage: { inputTokens: 500, outputTokens: 90, latencyMs: 1200 },
      model: "claude-opus-5-5",
      promptVersion: "intent-v1",
    }),
  };
  const service = new LeadScoringService(leadModel as never, messageModel as never, extractionModel as never, classifier, leadActivity);

  beforeEach(() => jest.clearAllMocks());

  it("scores a lead from its conversation, oldest message first, scoped to the organization", async () => {
    leadModel.findOne.mockReturnValue(chain({ _id: LEAD }));
    // The query returns newest first; the service must reverse it.
    messageModel.find.mockReturnValue(
      chain([
        { direction: MessageDirection.INBOUND, body: "How much?" },
        { direction: MessageDirection.OUTBOUND, body: "Hello! We have plots." },
      ]),
    );

    const intent = await service.scoreLead(ORG, LEAD);

    expect(messageModel.find).toHaveBeenCalledWith({ organizationId: ORG, leadId: LEAD });
    expect(classifier.classify).toHaveBeenCalledWith([
      { role: "agent", text: "Hello! We have plots." },
      { role: "customer", text: "How much?" },
    ]);
    expect(intent).toMatchObject({ label: IntentLabel.WARM, score: 60, source: IntentSource.AI, messageCount: 2 });
    expect(leadModel.updateOne).toHaveBeenCalledWith(
      { _id: LEAD, organizationId: ORG },
      expect.objectContaining({ score: 60, intent: expect.objectContaining({ label: IntentLabel.WARM }) }),
    );
    expect(leadActivity.record).toHaveBeenCalledWith(
      expect.objectContaining({ type: ActivityType.LEAD_INTENT_SCORED }),
    );
  });

  it("does not score a lead from another organization", async () => {
    leadModel.findOne.mockReturnValue(chain(null));
    await expect(service.scoreLead(ORG, LEAD)).rejects.toThrow(NotFoundException);
    expect(classifier.classify).not.toHaveBeenCalled();
  });

  it("records an agent correction and keeps the original AI label", async () => {
    leadModel.findOne.mockReturnValue(
      chain({ intent: { label: IntentLabel.COLD, source: IntentSource.AI, model: "claude-opus-5-5" } }),
    );

    const intent = await service.correctIntent(ORG, LEAD, "user-1", IntentLabel.HOT, "Called, wants to visit");

    expect(intent).toMatchObject({
      label: IntentLabel.HOT,
      source: IntentSource.AGENT,
      correctedFrom: IntentLabel.COLD,
      reason: "Called, wants to visit",
    });
    expect(intent.score).toBeGreaterThanOrEqual(75);
    expect(leadActivity.record).toHaveBeenCalledWith(
      expect.objectContaining({
        type: ActivityType.LEAD_INTENT_CORRECTED,
        actorId: "user-1",
        metadata: expect.objectContaining({ from: IntentLabel.COLD, to: IntentLabel.HOT }),
      }),
    );
  });

  it("falls back to the latest pasted chat when the lead has no WhatsApp messages", async () => {
    leadModel.findOne.mockReturnValue(chain({ _id: LEAD }));
    messageModel.find.mockReturnValue(chain([]));
    extractionModel.findOne.mockReturnValue(
      chain({ messages: [{ role: "customer", sender: "Bilal", text: "Budget 50 lakh, can I visit?" }] }),
    );
    leadModel.updateOne.mockResolvedValue({});

    await service.scoreLead(ORG, LEAD);

    expect(extractionModel.findOne).toHaveBeenCalledWith({ organizationId: ORG, leadId: LEAD });
    expect(classifier.classify).toHaveBeenCalledWith([{ role: "customer", text: "Budget 50 lakh, can I visit?" }]);
  });

  it("reports scoring as disabled when no classifier is configured", () => {
    const off = new LeadScoringService(leadModel as never, messageModel as never, extractionModel as never, null, leadActivity);
    expect(off.enabled).toBe(false);
    return expect(off.scoreLead(ORG, LEAD)).rejects.toThrow(/turned off/);
  });
});

describe("LeadScoringProcessor", () => {
  it("does not retry when the conversation cannot be classified", async () => {
    const scoring = {
      scoreLead: jest.fn().mockRejectedValue(new IntentClassificationError("empty", "empty_conversation")),
    } as unknown as LeadScoringService;
    const processor = new LeadScoringProcessor(scoring);
    await expect(processor.process({ data: { organizationId: ORG, leadId: LEAD } } as never)).rejects.toBeInstanceOf(
      UnrecoverableError,
    );
  });

  it("lets transient errors through so BullMQ retries them", async () => {
    const scoring = { scoreLead: jest.fn().mockRejectedValue(new Error("ECONNRESET")) } as unknown as LeadScoringService;
    const processor = new LeadScoringProcessor(scoring);
    await expect(
      processor.process({ data: { organizationId: ORG, leadId: LEAD } } as never),
    ).rejects.not.toBeInstanceOf(UnrecoverableError);
  });
});
