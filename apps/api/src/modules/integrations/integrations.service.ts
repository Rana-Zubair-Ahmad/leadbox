import { Injectable } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { IntegrationProvider, WhatsAppIntegrationSummary } from "@leadbox/shared";
import { Integration, IntegrationDocument } from "../../database/schemas/integration.schema";
import { ConnectWhatsAppDto } from "../whatsapp/dto/whatsapp.dto";
import { normalizePhone } from "../whatsapp/utils/phone.util";

@Injectable()
export class IntegrationsService {
  constructor(
    @InjectModel(Integration.name) private readonly integrationModel: Model<Integration>,
  ) {}

  async getWhatsAppStatus(organizationId: string): Promise<WhatsAppIntegrationSummary> {
    const integration = await this.integrationModel
      .findOne({ organizationId, provider: IntegrationProvider.WHATSAPP })
      .select("+credentials")
      .lean<IntegrationDocument>();

    if (!integration) {
      return { connected: false, isActive: false };
    }

    const settings = integration.settings as Record<string, string>;
    return {
      connected: true,
      isActive: integration.isActive,
      phoneNumber: settings.phoneNumber,
      displayName: settings.displayName,
      phoneNumberId: integration.credentials?.phoneNumberId,
      lastSyncAt: integration.lastSyncAt?.toISOString(),
    };
  }

  async connectWhatsApp(
    organizationId: string,
    dto: ConnectWhatsAppDto,
  ): Promise<WhatsAppIntegrationSummary> {
    const phoneNumber = normalizePhone(dto.phoneNumber);

    await this.integrationModel.findOneAndUpdate(
      { organizationId, provider: IntegrationProvider.WHATSAPP },
      {
        organizationId,
        provider: IntegrationProvider.WHATSAPP,
        name: "WhatsApp Business",
        isActive: true,
        credentials: {
          accessToken: dto.accessToken,
          phoneNumberId: dto.phoneNumberId,
          businessAccountId: dto.businessAccountId ?? "",
        },
        settings: {
          phoneNumber,
          displayName: dto.displayName ?? phoneNumber,
        },
        lastSyncAt: new Date(),
      },
      { upsert: true, new: true },
    );

    return this.getWhatsAppStatus(organizationId);
  }

  async disconnectWhatsApp(organizationId: string): Promise<WhatsAppIntegrationSummary> {
    await this.integrationModel.deleteOne({
      organizationId,
      provider: IntegrationProvider.WHATSAPP,
    });
    return { connected: false, isActive: false };
  }

  async getActiveWhatsAppIntegration(organizationId: string): Promise<IntegrationDocument | null> {
    return this.integrationModel
      .findOne({
        organizationId,
        provider: IntegrationProvider.WHATSAPP,
        isActive: true,
      })
      .select("+credentials")
      .lean<IntegrationDocument>();
  }
}
