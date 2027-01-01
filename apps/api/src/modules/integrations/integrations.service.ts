import { ConflictException, Injectable, Logger, OnApplicationBootstrap } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { IntegrationProvider, WhatsAppIntegrationSummary } from "@leadbox/shared";
import { Integration, IntegrationDocument } from "../../database/schemas/integration.schema";
import { Organization } from "../../database/schemas/organization.schema";
import { ConnectWhatsAppDto } from "../whatsapp/dto/whatsapp.dto";
import { normalizePhone } from "../whatsapp/utils/phone.util";

/** Marks an integration whose access token lives in the environment, not in the database. */
const ENV_SOURCE = "env";

@Injectable()
export class IntegrationsService implements OnApplicationBootstrap {
  private readonly logger = new Logger(IntegrationsService.name);

  constructor(
    @InjectModel(Integration.name) private readonly integrationModel: Model<Integration>,
    @InjectModel(Organization.name) private readonly organizationModel: Model<Organization>,
    private readonly config: ConfigService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.bindEnvWhatsApp();
  }

  /**
   * Connects the number from WHATSAPP_PHONE_NUMBER_ID to one organization and returns its id.
   * The organization is WHATSAPP_ORGANIZATION_ID, else the one bound earlier, else the only
   * organization there is. With several and no setting we refuse to guess, because a wrong
   * guess would show one company's customers to another.
   */
  async bindEnvWhatsApp(): Promise<string | null> {
    const phoneNumberId = this.config.get<string>("WHATSAPP_PHONE_NUMBER_ID");
    if (!phoneNumberId || !this.config.get<string>("WHATSAPP_ACCESS_TOKEN")) return null;

    const provider = IntegrationProvider.WHATSAPP;
    const configuredId = this.config.get<string>("WHATSAPP_ORGANIZATION_ID");
    const bound = await this.integrationModel
      .findOne({ provider, "settings.source": ENV_SOURCE, ...(configuredId ? { organizationId: configuredId } : {}) })
      .select("+credentials")
      .lean<IntegrationDocument>();
    if (bound?.credentials?.phoneNumberId === phoneNumberId) {
      return bound.isActive ? bound.organizationId.toString() : null;
    }

    let organizationId = configuredId || bound?.organizationId.toString();
    if (!organizationId) {
      const organizations = await this.organizationModel.find({ isActive: true }).select("_id").limit(2).lean();
      if (organizations.length === 1) organizationId = organizations[0]._id.toString();
    } else if (!(await this.organizationModel.exists({ _id: organizationId }))) {
      organizationId = undefined;
    }
    if (!organizationId) {
      this.logger.error("WhatsApp number from the environment is not linked: set WHATSAPP_ORGANIZATION_ID");
      return null;
    }

    const current = await this.integrationModel
      .findOne({ organizationId, provider })
      .select("+credentials")
      .lean<IntegrationDocument>();
    const currentId = current?.credentials?.phoneNumberId;
    if (!configuredId && !bound && currentId && currentId !== phoneNumberId && !isDevPhoneNumberId(currentId)) {
      this.logger.error(
        "The organization already has another WhatsApp number connected; set WHATSAPP_ORGANIZATION_ID to replace it",
      );
      return null;
    }

    await this.integrationModel.updateOne(
      { organizationId, provider },
      {
        $set: {
          name: "WhatsApp Business",
          isActive: true,
          credentials: {
            phoneNumberId,
            businessAccountId: this.config.get<string>("WHATSAPP_BUSINESS_ACCOUNT_ID", ""),
          },
          // The business phone number itself is filled in from the first webhook.
          settings: { source: ENV_SOURCE, displayName: "WhatsApp Business" },
        },
      },
      { upsert: true },
    );
    this.logger.log(`WhatsApp number from the environment linked to organization ${organizationId}`);
    return organizationId;
  }

  /** The organization that owns a WhatsApp number, or null. */
  async findOrganizationByPhoneNumberId(phoneNumberId: string): Promise<string | null> {
    if (phoneNumberId === this.config.get<string>("WHATSAPP_PHONE_NUMBER_ID")) {
      const organizationId = await this.bindEnvWhatsApp();
      if (organizationId) return organizationId;
    }
    const integration = await this.integrationModel
      .findOne({
        provider: IntegrationProvider.WHATSAPP,
        isActive: true,
        "credentials.phoneNumberId": phoneNumberId,
      })
      .select("organizationId")
      .lean<IntegrationDocument>();
    return integration?.organizationId?.toString() ?? null;
  }

  async getWhatsAppStatus(organizationId: string): Promise<WhatsAppIntegrationSummary> {
    const integration = await this.integrationModel
      .findOne({ organizationId, provider: IntegrationProvider.WHATSAPP })
      .select("+credentials")
      .lean<IntegrationDocument>();

    if (!integration || (!integration.isActive && integration.settings?.source === ENV_SOURCE)) {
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
    await this.assertNumberIsFree(organizationId, dto.phoneNumberId);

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
    const filter = { organizationId, provider: IntegrationProvider.WHATSAPP };
    // Keep the record of an environment-managed number, switched off, so the next webhook does not reconnect it.
    const kept = await this.integrationModel.updateOne({ ...filter, "settings.source": ENV_SOURCE }, { isActive: false });
    if (kept.matchedCount === 0) await this.integrationModel.deleteOne(filter);
    return { connected: false, isActive: false };
  }

  async getActiveWhatsAppIntegration(organizationId: string): Promise<IntegrationDocument | null> {
    const integration = await this.integrationModel
      .findOne({
        organizationId,
        provider: IntegrationProvider.WHATSAPP,
        isActive: true,
      })
      .select("+credentials")
      .lean<IntegrationDocument>();
    if (integration?.settings?.source !== ENV_SOURCE) return integration;

    const accessToken = this.config.get<string>("WHATSAPP_ACCESS_TOKEN");
    const sameNumber = integration.credentials?.phoneNumberId === this.config.get<string>("WHATSAPP_PHONE_NUMBER_ID");
    if (!accessToken || !sameNumber) return null;
    return Object.assign(integration, { credentials: { ...integration.credentials, accessToken } });
  }

  /** One number belongs to one organization; otherwise its messages could land in the wrong company. */
  private async assertNumberIsFree(organizationId: string, phoneNumberId: string): Promise<void> {
    if (isDevPhoneNumberId(phoneNumberId)) return;
    const owner = await this.findOrganizationByPhoneNumberId(phoneNumberId);
    if (owner && owner !== organizationId) {
      throw new ConflictException("This WhatsApp number is already connected to another organization");
    }
  }
}

/** Meta's ids are numeric; ids such as "dev-phone-id" are for local testing and may be shared. */
function isDevPhoneNumberId(phoneNumberId: string): boolean {
  return phoneNumberId.startsWith("dev");
}
