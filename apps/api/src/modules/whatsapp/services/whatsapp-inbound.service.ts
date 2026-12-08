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
import { Integration, IntegrationDocument } from "../../../database/schemas/integration.schema";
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

  async findOrganizationByPhoneNumberId(phoneNumberId: string): Promise<string | null> {
    const integration = await this.integrationModel
      .findOne({
        provider: IntegrationProvider.WHATSAPP,
        isActive: true,
        "credentials.phoneNumberId": phoneNumberId,
      })
      .select("+credentials")
      .lean<IntegrationDocument>();

    return integration?.organizationId?.toString() ?? null;
  }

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

    const message = await this.messageModel.create({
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
      deliveredAt: new Date(),
    });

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
      { lastSyncAt: new Date() },
    );

    // Judge the lead's interest a few seconds later, once the burst of messages settles.
    await this.leadScoring.enqueue(input.organizationId, lead._id.toString());

    return message;
  }

  async updateMessageStatus(
    organizationId: string,
    externalId: string,
    status: MessageStatus,
  ): Promise<void> {
    const update: Record<string, unknown> = { status };
    if (status === MessageStatus.DELIVERED) update.deliveredAt = new Date();
    if (status === MessageStatus.READ) update.readAt = new Date();
    if (status === MessageStatus.SENT) update.sentAt = new Date();

    await this.messageModel.updateOne({ organizationId, externalId }, update);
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
        ],
      })
      .lean<LeadDocument>();

    if (existing) return existing as LeadDocument;

    const defaults = await this.settingsModel.findOne({ organizationId }).lean();
    const leadDefaults = defaults?.leadDefaults;
    const nameParts = contactName?.trim().split(/\s+/) ?? [];
    const firstName = nameParts[0] ?? `WhatsApp ${digits.slice(-4)}`;
    const lastName = nameParts.length > 1 ? nameParts.slice(1).join(" ") : undefined;

    const lead = await this.leadModel.create({
      organizationId,
      firstName,
      lastName,
      phone: normalized.startsWith("+") ? normalized : `+${digits}`,
      source: LeadSource.WHATSAPP,
      pipelineId: leadDefaults?.pipelineId,
      stageId: leadDefaults?.stageId,
      assignedTo: leadDefaults?.assignTo,
    });

    await this.leadActivity.record({
      organizationId,
      type: ActivityType.LEAD_CREATED,
      leadId: lead._id.toString(),
      metadata: { source: LeadSource.WHATSAPP, autoCreated: true },
    });

    return lead;
  }
}
