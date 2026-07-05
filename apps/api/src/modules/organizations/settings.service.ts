import { Injectable } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { OrganizationSettings } from "@leadbox/shared";
import { Settings, SettingsDocument } from "../../database/schemas/settings.schema";
import { TenantScopedRepository } from "../../common/tenant/tenant-scoped.repository";
import { UpdateSettingsDto } from "./dto/organization.dto";

@Injectable()
export class SettingsService {
  constructor(@InjectModel(Settings.name) private readonly settingsModel: Model<Settings>) {}

  async get(organizationId: string): Promise<OrganizationSettings> {
    const settings = await this.getOrCreate(organizationId);
    return toSettingsResponse(settings);
  }

  async update(organizationId: string, dto: UpdateSettingsDto): Promise<OrganizationSettings> {
    const settings = await this.getOrCreate(organizationId);

    if (dto.notifications) {
      Object.assign(settings.notifications, dto.notifications);
    }
    if (dto.businessHours) {
      Object.assign(settings.businessHours, dto.businessHours);
    }
    if (dto.branding) {
      Object.assign(settings.branding, dto.branding);
    }

    await settings.save();
    return toSettingsResponse(settings);
  }

  private async getOrCreate(organizationId: string): Promise<SettingsDocument> {
    const repo = new TenantScopedRepository(this.settingsModel, organizationId);
    let settings = await repo.findOne();
    if (!settings) {
      settings = await this.settingsModel.create({ organizationId });
    }
    return settings;
  }
}

function toSettingsResponse(settings: SettingsDocument): OrganizationSettings {
  return {
    notifications: {
      emailEnabled: settings.notifications.emailEnabled,
      pushEnabled: settings.notifications.pushEnabled,
      whatsappEnabled: settings.notifications.whatsappEnabled,
    },
    businessHours: {
      timezone: settings.businessHours.timezone,
      days: settings.businessHours.days,
      startTime: settings.businessHours.startTime,
      endTime: settings.businessHours.endTime,
    },
    branding: {
      primaryColor: settings.branding.primaryColor,
      logoUrl: settings.branding.logoUrl,
    },
    features: settings.features ?? {},
  };
}
