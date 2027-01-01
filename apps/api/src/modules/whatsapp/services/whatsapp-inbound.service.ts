import { Injectable } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import {
  ActivityType,
  IntegrationProvider,
  LeadSource,
  MessageDirection,
  MessageStatus,
} from "@leadbox/shared";
import { Integration } from "../../../database/schemas/integration.schema";
import { Lead, LeadDocument } from "../../../database/schemas/lead.schema";
import { WhatsAppMessage, WhatsAppMessageDocument } from "../../../database/schemas/whatsapp-message.schema";
import { Settings } from "../../../database/schemas/settings.schema";
import { LeadScoringQueue } from "../../ai/lead-scoring.queue";
import { LeadActivityService } from "../../leads/services/lead-activity.service";
import { normalizePhone } from "../utils/phone.util";

export interface InboundMessageInput {
  organizationId: string;
  from: string;
  to: string;
  body: string;
  externalId?: string;
  contactName?: string;
  mediaUrl?: string;
  mediaMimeType?: string;
  /** Meta message type; defaults to text. */
  type?: string;
  /** When the customer sent it. The 24-hour reply window counts from here. */
  sentAt?: Date;
}

/** For each status, the statuses it may replace. */
const STATUS_COMES_AFTER: Record<MessageStatus, MessageStatus[]> = {
  [MessageStatus.PENDING]: [],
  [MessageStatus.SENT]: [MessageStatus.PENDING],
  [MessageStatus.FAILED]: [MessageStatus.PENDING, MessageStatus.SENT],
  [MessageStatus.DELIVERED]: [MessageStatus.PENDING, MessageStatus.SENT, MessageStatus.FAILED],
  [MessageStatus.READ]: [MessageStatus.PENDING, MessageStatus.SENT, MessageStatus.FAILED, MessageStatus.DELIVERED],
};

export function isDuplicateKey(err: unknown): boolean {
  return (err as { code?: number } | null)?.code === 11000;
}

@Injectable()
export class WhatsAppInboundService {
  constructor(
    @InjectModel(Integration.name) private readonly integrationModel: Model<Integration>,
    @InjectModel(Lead.name) private readonly leadModel: Model<Lead>,
    @InjectModel(WhatsAppMessage.name) private readonly messageModel: Model<WhatsAppMessage>,
    @InjectModel(Settings.name) private readonly settingsModel: Model<Settings>,
    private readonly leadActivity: LeadActivityService,
    private readonly leadScoring: LeadScoringQueue,
  ) {}

  async processInbound(input: InboundMessageInput): Promise<WhatsAppMessageDocument> {
    if (input.externalId) {
      const existing = await this.messageModel.findOne({
        organizationId: input.organizationId,
        externalId: input.externalId,
      });
      if (existing) return existing;
    }

    const lead = await this.findOrCreateLead(
      input.organizationId,
      input.from,
      input.contactName,
    );

    const record = {
      organizationId: input.organizationId,
      leadId: lead._id.toString(),
      direction: MessageDirection.INBOUND,
      status: MessageStatus.DELIVERED,
      from: normalizePhone(input.from),
      to: normalizePhone(input.to),
      body: input.body,
      mediaUrl: input.mediaUrl,
      mediaMimeType: input.mediaMimeType,
      externalId: input.externalId,
      type: input.type ?? "text",
      sentAt: input.sentAt ?? new Date(),
      deliveredAt: new Date(),
    };
    let message: WhatsAppMessageDocument;
    try {
      message = await this.messageModel.create(record);
    } catch (err) {
      // The same message was saved at the same moment by another worker: the unique index decides.
      const winner =
        isDuplicateKey(err) &&
        (await this.messageModel.findOne({ organizationId: input.organizationId, externalId: input.externalId }));
      if (!winner) throw err;
      return winner;
    }

    await this.leadModel.updateOne(
      { _id: lead._id, organizationId: input.organizationId },
      { lastContactedAt: new Date() },
    );

    await this.leadActivity.record({
      organizationId: input.organizationId,
      type: ActivityType.MESSAGE_RECEIVED,
      leadId: lead._id.toString(),
      metadata: {
        messageId: message._id.toString(),
        preview: input.body.slice(0, 120),
      },
    });

    await this.integrationModel.updateOne(
      { organizationId: input.organizationId, provider: IntegrationProvider.WHATSAPP },
      { lastSyncAt: new Date(), ...(input.to ? { "settings.phoneNumber": normalizePhone(input.to) } : {}) },
    );

    // Judge the lead's interest a few seconds later, once the burst of messages settles.
    await this.leadScoring.enqueue(input.organizationId, lead._id.toString());

    return message;
  }

  /**
   * Applies a delivery update from Meta. Updates arrive in any order, so a status only ever
   * moves forward (a late "delivered" never replaces "read"). Returns false when no such
   * outbound message is saved (yet).
   */
  async updateMessageStatus(
    organizationId: string,
    externalId: string,
    status: MessageStatus,
    details: { at?: Date; errorCode?: number; errorMessage?: string } = {},
  ): Promise<boolean> {
    const at = details.at ?? new Date();
    const update: Record<string, unknown> = { status };
    if (status === MessageStatus.DELIVERED) update.deliveredAt = at;
    if (status === MessageStatus.READ) update.readAt = at;
    if (status === MessageStatus.SENT) update.sentAt = at;
    if (status === MessageStatus.FAILED) {
      update.errorCode = details.errorCode;
      update.errorMessage = details.errorMessage;
    }

    const filter = { organizationId, externalId, direction: MessageDirection.OUTBOUND };
    const result = await this.messageModel.updateOne({ ...filter, status: { $in: STATUS_COMES_AFTER[status] } }, update);
    if (result.matchedCount > 0) return true;
    return (await this.messageModel.exists(filter)) !== null;
  }

  private async findOrCreateLead(
    organizationId: string,
    phone: string,
    contactName?: string,
  ): Promise<LeadDocument> {
    const normalized = normalizePhone(phone);
    const digits = normalized.replace(/\D/g, "");

    const existing = await this.leadModel
      .findOne({
        organizationId,
        deletedAt: null,
        $or: [
          { phone: normalized },
          { phone: `+${digits}` },
          { phone: digits },
          { whatsappId: digits },
        ],
      })
      .lean<LeadDocument>();

    if (existing) return existing as LeadDocument;

    const defaults = await this.settingsModel.findOne({ organizationId }).lean();
    const leadDefaults = defaults?.leadDefaults;
    const nameParts = contactName?.trim().split(/\s+/) ?? [];
    const firstName = nameParts[0] ?? `WhatsApp ${digits.slice(-4)}`;
    const lastName = nameParts.length > 1 ? nameParts.slice(1).join(" ") : undefined;

    const record = {
      organizationId,
      firstName,
      lastName,
      phone: normalized.startsWith("+") ? normalized : `+${digits}`,
      whatsappId: digits,
      source: LeadSource.WHATSAPP,
      pipelineId: leadDefaults?.pipelineId,
      stageId: leadDefaults?.stageId,
      assignedTo: leadDefaults?.assignTo,
    };
    let lead: LeadDocument;
    try {
      lead = await this.leadModel.create(record);
    } catch (err) {
      // Two first messages at once: the other worker created the lead, so use that one.
      const winner =
        isDuplicateKey(err) &&
        (await this.leadModel.findOne({ organizationId, whatsappId: digits, deletedAt: null }).lean<LeadDocument>());
      if (!winner) throw err;
      return winner;
    }

    await this.leadActivity.record({
      organizationId,
      type: ActivityType.LEAD_CREATED,
      leadId: lead._id.toString(),
      metadata: { source: LeadSource.WHATSAPP, autoCreated: true },
    });

    return lead;
  }
}
