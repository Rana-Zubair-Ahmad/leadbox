import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { OrganizationSummary } from "@leadbox/shared";
import {
  Organization,
  OrganizationDocument,
} from "../../database/schemas/organization.schema";
import { UpdateOrganizationDto } from "./dto/organization.dto";

@Injectable()
export class OrganizationsService {
  constructor(
    @InjectModel(Organization.name) private readonly orgModel: Model<Organization>,
  ) {}

  async getById(organizationId: string): Promise<OrganizationSummary> {
    const org = await this.orgModel.findById(organizationId).lean<OrganizationDocument>();
    if (!org) throw new NotFoundException("Organization not found");
    return toOrganizationSummary(org);
  }

  async update(organizationId: string, dto: UpdateOrganizationDto): Promise<OrganizationSummary> {
    const org = await this.orgModel.findById(organizationId);
    if (!org) throw new NotFoundException("Organization not found");

    if (dto.name) org.name = dto.name.trim();
    if (dto.logoUrl !== undefined) org.logoUrl = dto.logoUrl;
    if (dto.website !== undefined) org.website = dto.website;
    if (dto.phone !== undefined) org.phone = dto.phone;
    if (dto.email !== undefined) org.email = dto.email?.toLowerCase().trim();
    if (dto.address !== undefined) org.address = dto.address;
    if (dto.timezone) org.timezone = dto.timezone;
    if (dto.locale) org.locale = dto.locale;

    await org.save();
    return toOrganizationSummary(org);
  }
}

function toOrganizationSummary(org: OrganizationDocument): OrganizationSummary {
  return {
    id: org._id.toString(),
    name: org.name,
    slug: org.slug,
    logoUrl: org.logoUrl,
    website: org.website,
    phone: org.phone,
    email: org.email,
    address: org.address,
    timezone: org.timezone,
    locale: org.locale,
    isActive: org.isActive,
  };
}
