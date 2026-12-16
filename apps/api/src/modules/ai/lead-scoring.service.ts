import { Inject, Injectable, Logger, NotFoundException, ServiceUnavailableException } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import {
  ActivityType,
  IntentLabel,
  IntentSource,
  LeadIntent,
  MessageDirection,
} from "@leadbox/shared";
import { Lead } from "../../database/schemas/lead.schema";
import { WhatsAppMessage } from "../../database/schemas/whatsapp-message.schema";
import { LeadExtraction } from "../../database/schemas/lead-extraction.schema";
import { LeadActivityService } from "../leads/services/lead-activity.service";
import { INTENT_CLASSIFIER } from "./ai.constants";
import { ConversationMessage, IntentClassifier, SCORE_BANDS } from "./intent/intent.types";
import { RULES_VERSION } from "./intent/rules-intent.classifier";
import { MAX_MESSAGES } from "./intent/prompt";

@Injectable()
export class LeadScoringService {
  private readonly logger = new Logger(LeadScoringService.name);

  constructor(
    @InjectModel(Lead.name) private readonly leadModel: Model<Lead>,
    @InjectModel(WhatsAppMessage.name) private readonly messageModel: Model<WhatsAppMessage>,
    @InjectModel(LeadExtraction.name) private readonly extractionModel: Model<LeadExtraction>,
    @Inject(INTENT_CLASSIFIER) private readonly classifier: IntentClassifier | null,
    private readonly leadActivity: LeadActivityService,
  ) {}

  get enabled(): boolean {
    return this.classifier !== null;
  }

  /** Loads the lead's conversation (WhatsApp, or a pasted chat), classifies it, and stores the result. */
  async scoreLead(organizationId: string, leadId: string): Promise<LeadIntent> {
    if (!this.classifier) {
      throw new ServiceUnavailableException("Lead intent scoring is turned off");
    }
    const lead = await this.leadModel.findOne({ _id: leadId, organizationId }).select("_id").lean();
    if (!lead) throw new NotFoundException("Lead not found");

    const messages = await this.loadConversation(organizationId, leadId);
    const result = await this.classifier.classify(messages);
    const { prediction } = result;

    const intent: LeadIntent = {
      label: prediction.label,
      score: prediction.score,
      reason: prediction.reason,
      nextAction: prediction.nextAction || undefined,
      language: prediction.language,
      source: result.model === RULES_VERSION ? IntentSource.RULES : IntentSource.AI,
      model: result.model,
      promptVersion: result.promptVersion,
      messageCount: messages.length,
      scoredAt: new Date().toISOString(),
    };

    await this.leadModel.updateOne({ _id: leadId, organizationId }, { intent, score: intent.score });
    await this.leadActivity.record({
      organizationId,
      type: ActivityType.LEAD_INTENT_SCORED,
      leadId,
      metadata: {
        label: intent.label,
        score: intent.score,
        reason: intent.reason,
        signals: prediction.signals,
        model: intent.model,
        promptVersion: intent.promptVersion,
        inputTokens: result.usage.inputTokens,
        outputTokens: result.usage.outputTokens,
        latencyMs: result.usage.latencyMs,
      },
    });
    this.logger.log(
      `Scored lead ${leadId}: ${intent.label} (${intent.score}) via ${intent.model} in ${result.usage.latencyMs}ms`,
    );
    return intent;
  }

  /**
   * An agent overrides the label. The original AI label is kept in correctedFrom and
   * the correction is logged as an activity — these pairs are the feedback data for
   * improving the prompt (see docs/ai/intent-scoring.md).
   */
  async correctIntent(
    organizationId: string,
    leadId: string,
    actorId: string,
    label: IntentLabel,
    reason?: string,
  ): Promise<LeadIntent> {
    const lead = await this.leadModel.findOne({ _id: leadId, organizationId }).select("intent").lean();
    if (!lead) throw new NotFoundException("Lead not found");

    const previous = lead.intent;
    const band = SCORE_BANDS[label];
    const intent: LeadIntent = {
      label,
      score: Math.round((band.min + band.max) / 2),
      reason: reason?.trim() || "Set by an agent.",
      source: IntentSource.AGENT,
      // Keep the first machine label if an agent corrects twice.
      correctedFrom:
        previous?.source === IntentSource.AGENT ? previous.correctedFrom : previous?.label,
      language: previous?.language,
      messageCount: previous?.messageCount,
      scoredAt: new Date().toISOString(),
    };

    await this.leadModel.updateOne({ _id: leadId, organizationId }, { intent, score: intent.score });
    await this.leadActivity.record({
      organizationId,
      type: ActivityType.LEAD_INTENT_CORRECTED,
      actorId,
      leadId,
      metadata: {
        from: previous?.label ?? null,
        fromSource: previous?.source ?? null,
        fromModel: previous?.model ?? null,
        fromPromptVersion: previous?.promptVersion ?? null,
        to: label,
        reason: intent.reason,
      },
    });
    return intent;
  }

  private async loadConversation(organizationId: string, leadId: string): Promise<ConversationMessage[]> {
    const docs = await this.messageModel
      .find({ organizationId, leadId })
      .sort({ createdAt: -1 })
      .limit(MAX_MESSAGES)
      .select("direction body")
      .lean();
    if (docs.length > 0) {
      return docs.reverse().map((m) => ({
        role: m.direction === MessageDirection.INBOUND ? "customer" : "agent",
        text: m.body,
      }));
    }
    // Leads created from a pasted chat have no WhatsApp messages: use the latest pasted chat.
    const extraction = await this.extractionModel
      .findOne({ organizationId, leadId })
      .sort({ createdAt: -1 })
      .select("messages")
      .lean();
    return (extraction?.messages ?? [])
      .slice(-MAX_MESSAGES)
      .map((m) => ({ role: m.role, text: m.text }));
  }
}
