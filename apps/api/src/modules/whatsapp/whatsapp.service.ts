import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model, Types } from "mongoose";
import {
  ActivityType,
  MessageDirection,
  MessageStatus,
  WhatsAppConversationSummary,
  WhatsAppMessageSummary,
} from "@leadbox/shared";
import { Lead, LeadDocument } from "../../database/schemas/lead.schema";
import { WhatsAppMessage, WhatsAppMessageDocument } from "../../database/schemas/whatsapp-message.schema";
import { TenantScopedRepository } from "../../common/tenant/tenant-scoped.repository";
import { IntegrationsService } from "../integrations/integrations.service";
import { LeadActivityService } from "../leads/services/lead-activity.service";
import { SendWhatsAppMessageDto } from "./dto/whatsapp.dto";
import { WhatsAppApiClient } from "./services/whatsapp-api.client";
import { WhatsAppInboundService } from "./services/whatsapp-inbound.service";
import { normalizePhone } from "./utils/phone.util";

@Injectable()
export class WhatsAppService {
  constructor(
    @InjectModel(Lead.name) private readonly leadModel: Model<Lead>,
    @InjectModel(WhatsAppMessage.name) private readonly messageModel: Model<WhatsAppMessage>,
    private readonly integrationsService: IntegrationsService,
    private readonly inboundService: WhatsAppInboundService,
    private readonly apiClient: WhatsAppApiClient,
    private readonly leadActivity: LeadActivityService,
  ) {}

  async listConversations(organizationId: string): Promise<WhatsAppConversationSummary[]> {
    const rows = await this.messageModel.aggregate<{
      _id: Types.ObjectId;
      lastMessage: string;
      lastMessageAt: Date;
      lastDirection: MessageDirection;
      unreadCount: number;
    }>([
      { $match: { organizationId: new Types.ObjectId(organizationId), leadId: { $exists: true } } },
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: "$leadId",
          lastMessage: { $first: "$body" },
          lastMessageAt: { $first: "$createdAt" },
          lastDirection: { $first: "$direction" },
          unreadCount: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ["$direction", MessageDirection.INBOUND] },
                    { $ne: ["$status", MessageStatus.READ] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
      { $sort: { lastMessageAt: -1 } },
      { $limit: 100 },
    ]);

    if (rows.length === 0) return [];

    const leadIds = rows.map((r) => r._id.toString());
    const leads = await this.leadModel
      .find({ organizationId, _id: { $in: leadIds }, deletedAt: null })
      .lean<LeadDocument[]>();
    const leadMap = new Map(leads.map((l) => [l._id.toString(), l]));

    const conversations: WhatsAppConversationSummary[] = [];

    for (const row of rows) {
      const lead = leadMap.get(row._id.toString());
      if (!lead) continue;
      const name = [lead.firstName, lead.lastName].filter(Boolean).join(" ");
      conversations.push({
        leadId: lead._id.toString(),
        leadName: name,
        phone: lead.phone ?? "",
        lastMessage: row.lastMessage,
        lastMessageAt: row.lastMessageAt.toISOString(),
        lastDirection: row.lastDirection,
        unreadCount: row.unreadCount,
      });
    }

    return conversations;
  }

  async listMessages(
    organizationId: string,
    leadId: string,
  ): Promise<WhatsAppMessageSummary[]> {
    const repo = new TenantScopedRepository(this.leadModel, organizationId);
    const lead = await repo.findById(leadId);
    if (!lead) throw new NotFoundException("Lead not found");

    const messages = await this.messageModel
      .find({ organizationId, leadId })
      .sort({ createdAt: 1 })
      .lean<WhatsAppMessageDocument[]>();

    await this.messageModel.updateMany(
      {
        organizationId,
        leadId,
        direction: MessageDirection.INBOUND,
        status: { $ne: MessageStatus.READ },
      },
      { status: MessageStatus.READ, readAt: new Date() },
    );

    return messages.map((m) => this.toMessageSummary(m));
  }

  async sendMessage(
    organizationId: string,
    actorId: string,
    dto: SendWhatsAppMessageDto,
  ): Promise<WhatsAppMessageSummary> {
    const integration = await this.integrationsService.getActiveWhatsAppIntegration(organizationId);
    if (!integration) {
      throw new BadRequestException("WhatsApp is not connected. Connect it in Settings first.");
    }

    const repo = new TenantScopedRepository(this.leadModel, organizationId);
    const lead = await repo.findById(dto.leadId);
    if (!lead) throw new NotFoundException("Lead not found");
    if (!lead.phone) throw new BadRequestException("Lead has no phone number");

    const settings = integration.settings as Record<string, string>;
    const fromNumber = settings.phoneNumber ?? "";
    const toNumber = normalizePhone(lead.phone);

    const result = await this.apiClient.sendTextMessage({
      accessToken: integration.credentials.accessToken,
      phoneNumberId: integration.credentials.phoneNumberId,
      to: toNumber,
      body: dto.body.trim(),
    });

    const now = new Date();
    const message = await this.messageModel.create({
      organizationId,
      leadId: lead._id.toString(),
      direction: MessageDirection.OUTBOUND,
      status: result.status,
      from: fromNumber,
      to: toNumber,
      body: dto.body.trim(),
      externalId: result.externalId,
      sentAt: result.status === MessageStatus.SENT ? now : undefined,
    });

    await this.leadModel.updateOne(
      { _id: lead._id, organizationId },
      { lastContactedAt: now },
    );

    await this.leadActivity.record({
      organizationId,
      type: ActivityType.MESSAGE_SENT,
      actorId,
      leadId: lead._id.toString(),
      metadata: {
        messageId: message._id.toString(),
        preview: dto.body.trim().slice(0, 120),
      },
    });

    return this.toMessageSummary(message);
  }

  async simulateInbound(
    organizationId: string,
    from: string,
    body: string,
    contactName?: string,
  ): Promise<WhatsAppMessageSummary> {
    const integration = await this.integrationsService.getActiveWhatsAppIntegration(organizationId);
    const settings = (integration?.settings ?? {}) as Record<string, string>;
    const to = settings.phoneNumber ?? "+0000000000";

    const message = await this.inboundService.processInbound({
      organizationId,
      from,
      to,
      body,
      contactName,
      externalId: `dev-inbound-${Date.now()}`,
    });

    return this.toMessageSummary(message);
  }

  private toMessageSummary(message: WhatsAppMessageDocument): WhatsAppMessageSummary {
    return {
      id: message._id.toString(),
      leadId: message.leadId,
      direction: message.direction,
      status: message.status,
      from: message.from,
      to: message.to,
      body: message.body,
      mediaUrl: message.mediaUrl,
      sentAt: message.sentAt?.toISOString(),
      deliveredAt: message.deliveredAt?.toISOString(),
      readAt: message.readAt?.toISOString(),
      createdAt: (message as { createdAt?: Date }).createdAt?.toISOString() ?? new Date().toISOString(),
    };
  }
}
