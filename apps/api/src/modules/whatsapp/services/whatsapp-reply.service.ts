import { Inject, Injectable, Logger } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { ActivityType, MessageDirection, MessageStatus } from "@leadbox/shared";
import { Lead, LeadDocument } from "../../../database/schemas/lead.schema";
import { Organization } from "../../../database/schemas/organization.schema";
import { WhatsAppMessage, WhatsAppMessageDocument } from "../../../database/schemas/whatsapp-message.schema";
import { REPLY_AGENT } from "../../ai/ai.constants";
import { KnownLeadDetails } from "../../ai/extract/extraction.types";
import { ConversationMessage } from "../../ai/intent/intent.types";
import { MAX_MESSAGES } from "../../ai/intent/prompt";
import { LeadExtractionService } from "../../ai/lead-extraction.service";
import { ReplyAgent } from "../../ai/reply/reply.types";
import { IntegrationsService } from "../../integrations/integrations.service";
import { LeadActivityService } from "../../leads/services/lead-activity.service";
import { isWindowOpen } from "../utils/service-window";
import { REPLYABLE_TYPES } from "../whatsapp.constants";
import { WhatsAppApiClient } from "./whatsapp-api.client";
import { isDuplicateKey } from "./whatsapp-inbound.service";

/** Meta did not accept the message and nothing was sent, so the job may run again. */
export class RetryableSendError extends Error {}

const OUTCOME_UNKNOWN = "Sending was interrupted, so it may or may not have been delivered. Not sent again automatically.";

/**
 * Answers one customer message, at most once.
 *
 *  1. The reply text is saved first, linked to the customer message by a unique index.
 *  2. `sendAttemptedAt` is set atomically right before calling Meta.
 *  3. A retry that finds `sendAttemptedAt` set does not send again. We would rather miss one
 *     reply (shown as failed in the inbox) than send a customer the same message twice.
 *     It is cleared only when Meta clearly did not accept the message.
 */
@Injectable()
export class WhatsAppReplyService {
  private readonly logger = new Logger(WhatsAppReplyService.name);

  constructor(
    @InjectModel(WhatsAppMessage.name) private readonly messageModel: Model<WhatsAppMessage>,
    @InjectModel(Lead.name) private readonly leadModel: Model<Lead>,
    @InjectModel(Organization.name) private readonly organizationModel: Model<Organization>,
    @Inject(REPLY_AGENT) private readonly agent: ReplyAgent | null,
    private readonly extraction: LeadExtractionService,
    private readonly integrations: IntegrationsService,
    private readonly apiClient: WhatsAppApiClient,
    private readonly leadActivity: LeadActivityService,
  ) {}

  async replyTo(organizationId: string, messageId: string, lastAttempt: boolean): Promise<string> {
    const inbound = await this.messageModel.findOne({ _id: messageId, organizationId }).lean<WhatsAppMessageDocument>();
    if (!this.agent || !inbound?.externalId || !inbound.leadId) return "skipped: nothing to answer";

    let draft = await this.messageModel
      .findOne({ organizationId, inReplyTo: inbound.externalId })
      .lean<WhatsAppMessageDocument>();
    if (draft && draft.status !== MessageStatus.PENDING) return "skipped: already answered";
    if (draft?.sendAttemptedAt) {
      await this.messageModel.updateOne(
        { _id: draft._id, status: MessageStatus.PENDING },
        { status: MessageStatus.FAILED, errorMessage: OUTCOME_UNKNOWN },
      );
      return "stopped: earlier attempt has an unknown outcome";
    }

    const lead = await this.leadModel.findOne({ _id: inbound.leadId, organizationId }).lean<LeadDocument>();
    const reason = lead ? await this.reasonToStaySilent(organizationId, inbound) : "lead was deleted";
    if (!lead || reason) {
      if (draft) await this.messageModel.deleteOne({ _id: draft._id, sendAttemptedAt: null });
      return `skipped: ${reason}`;
    }

    if (!draft) {
      draft = await this.writeDraft(organizationId, inbound, lead);
      if (!draft) return "skipped: no reply needed";
      // Writing takes seconds; a team member or the customer may have written meanwhile.
      const changed = await this.reasonToStaySilent(organizationId, inbound);
      if (changed) {
        await this.messageModel.deleteOne({ _id: draft._id, sendAttemptedAt: null });
        return `skipped: ${changed}`;
      }
    }
    return this.send(organizationId, draft, lastAttempt);
  }

  private async reasonToStaySilent(organizationId: string, inbound: WhatsAppMessageDocument): Promise<string | null> {
    const since = { organizationId, leadId: inbound.leadId, _id: { $gt: inbound._id } };
    const [newer, human] = await Promise.all([
      this.messageModel.exists({ ...since, direction: MessageDirection.INBOUND, type: { $in: REPLYABLE_TYPES } }),
      this.messageModel.exists({
        ...since,
        direction: MessageDirection.OUTBOUND,
        inReplyTo: null,
        status: { $ne: MessageStatus.FAILED },
      }),
    ]);
    if (newer) return "a newer message will be answered instead";
    if (human) return "a team member already answered";
    if (!isWindowOpen(inbound.sentAt)) return "the 24-hour window has closed";
    return null;
  }

  private async writeDraft(
    organizationId: string,
    inbound: WhatsAppMessageDocument,
    lead: LeadDocument,
  ): Promise<WhatsAppMessageDocument | null> {
    const leadId = lead._id.toString();
    const messages = await this.loadHistory(organizationId, leadId);

    let known: KnownLeadDetails = { name: null, requirement: null, location: null, timeline: null, budget: null };
    try {
      known = await this.extraction.updateLeadFromConversation(organizationId, leadId, messages);
    } catch (err) {
      // The customer still deserves an answer; details are read again on the next message.
      this.logger.warn(`Could not read details for lead ${leadId}: ${(err as Error).message}`);
    }

    const organization = await this.organizationModel.findById(organizationId).select("name").lean();
    const result = await this.agent!.reply({ businessName: organization?.name ?? "us", messages, known });
    this.logger.log(`Wrote reply for lead ${leadId} via ${result.model} in ${result.usage.latencyMs}ms`);
    if (!result.reply) return null;

    try {
      return await this.messageModel.create({
        organizationId,
        leadId,
        direction: MessageDirection.OUTBOUND,
        status: MessageStatus.PENDING,
        from: inbound.to,
        to: inbound.from,
        body: result.reply,
        inReplyTo: inbound.externalId,
      });
    } catch (err) {
      if (isDuplicateKey(err)) return null; // Another worker is answering this message.
      throw err;
    }
  }

  private async loadHistory(organizationId: string, leadId: string): Promise<ConversationMessage[]> {
    const docs = await this.messageModel
      .find({ organizationId, leadId, status: { $nin: [MessageStatus.FAILED, MessageStatus.PENDING] } })
      .sort({ createdAt: -1 })
      .limit(MAX_MESSAGES)
      .select("direction body")
      .lean();
    return docs.reverse().map((m) => ({
      role: m.direction === MessageDirection.INBOUND ? "customer" : "agent",
      text: m.body,
    }));
  }

  private async send(organizationId: string, draft: WhatsAppMessageDocument, lastAttempt: boolean): Promise<string> {
    // Read credentials before claiming, so a database error here cannot block the retry.
    const integration = await this.integrations.getActiveWhatsAppIntegration(organizationId);
    if (!integration) {
      await this.messageModel.updateOne(
        { _id: draft._id },
        { status: MessageStatus.FAILED, errorMessage: "WhatsApp is not connected" },
      );
      return "failed: WhatsApp is not connected";
    }

    const claimed = await this.messageModel.findOneAndUpdate(
      { _id: draft._id, status: MessageStatus.PENDING, sendAttemptedAt: null },
      { sendAttemptedAt: new Date() },
    );
    if (!claimed) return "skipped: already being sent";

    const result = await this.apiClient.sendTextMessage({
      accessToken: integration.credentials.accessToken,
      phoneNumberId: integration.credentials.phoneNumberId,
      to: draft.to,
      body: draft.body,
    });

    if (result.failure === "retryable" && !lastAttempt) {
      await this.messageModel.updateOne({ _id: draft._id }, { $unset: { sendAttemptedAt: 1 } });
      throw new RetryableSendError(result.errorMessage);
    }

    const now = new Date();
    await this.messageModel.updateOne(
      { _id: draft._id },
      {
        status: result.status,
        externalId: result.externalId,
        errorCode: result.errorCode,
        errorMessage: result.errorMessage,
        sentAt: result.status === MessageStatus.SENT ? now : undefined,
      },
    );
    if (result.status !== MessageStatus.SENT) return `failed: ${result.errorMessage}`;

    const leadId = draft.leadId!.toString();
    await this.leadModel.updateOne({ _id: leadId, organizationId }, { lastContactedAt: now });
    await this.leadActivity.record({
      organizationId,
      type: ActivityType.MESSAGE_SENT,
      leadId,
      metadata: { messageId: draft._id.toString(), preview: draft.body.slice(0, 120), automatic: true },
    });
    return "sent";
  }
}
