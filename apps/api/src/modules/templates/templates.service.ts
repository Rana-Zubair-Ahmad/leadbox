import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { FilterQuery, Model } from "mongoose";
import { TemplateListResponse, TemplateSummary } from "@leadbox/shared";
import { Template, TemplateDocument } from "../../database/schemas/template.schema";
import { TenantScopedRepository } from "../../common/tenant/tenant-scoped.repository";
import {
  CreateTemplateDto,
  TemplateListQueryDto,
  UpdateTemplateDto,
} from "./dto/template.dto";

@Injectable()
export class TemplatesService {
  constructor(@InjectModel(Template.name) private readonly templateModel: Model<Template>) {}

  async list(organizationId: string, query: TemplateListQueryDto): Promise<TemplateListResponse> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 50;
    const filter: FilterQuery<Template> = { organizationId, deletedAt: null };
    if (query.type) filter.type = query.type;

    const [items, total] = await Promise.all([
      this.templateModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean<TemplateDocument[]>(),
      this.templateModel.countDocuments(filter),
    ]);

    return { items: items.map(toSummary), total, page, limit };
  }

  async getById(organizationId: string, id: string): Promise<TemplateSummary> {
    const repo = new TenantScopedRepository(this.templateModel, organizationId);
    const template = await repo.findById(id).lean<TemplateDocument>();
    if (!template) throw new NotFoundException("Template not found");
    return toSummary(template);
  }

  async create(organizationId: string, dto: CreateTemplateDto): Promise<TemplateSummary> {
    const variables = dto.variables ?? extractVariables(dto.body);
    const template = await this.templateModel.create({
      organizationId,
      name: dto.name.trim(),
      type: dto.type,
      subject: dto.subject?.trim(),
      body: dto.body,
      variables,
      language: dto.language ?? "en",
      isApproved: dto.isApproved ?? false,
    });
    return toSummary(template);
  }

  async update(
    organizationId: string,
    id: string,
    dto: UpdateTemplateDto,
  ): Promise<TemplateSummary> {
    const template = await this.templateModel.findOne({
      _id: id,
      organizationId,
      deletedAt: null,
    });
    if (!template) throw new NotFoundException("Template not found");

    if (dto.name !== undefined) template.name = dto.name.trim();
    if (dto.type !== undefined) template.type = dto.type;
    if (dto.subject !== undefined) template.subject = dto.subject?.trim();
    if (dto.body !== undefined) {
      template.body = dto.body;
      template.variables = dto.variables ?? extractVariables(dto.body);
    } else if (dto.variables !== undefined) {
      template.variables = dto.variables;
    }
    if (dto.language !== undefined) template.language = dto.language;
    if (dto.isApproved !== undefined) template.isApproved = dto.isApproved;

    await template.save();
    return toSummary(template);
  }

  async remove(organizationId: string, id: string): Promise<void> {
    const result = await this.templateModel.updateOne(
      { _id: id, organizationId, deletedAt: null },
      { deletedAt: new Date() },
    );
    if (result.matchedCount === 0) throw new NotFoundException("Template not found");
  }

  render(body: string, variables: Record<string, string>): string {
    return body.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key: string) => variables[key] ?? "");
  }
}

function extractVariables(body: string): string[] {
  const matches = body.matchAll(/\{\{\s*(\w+)\s*\}\}/g);
  return [...new Set([...matches].map((m) => m[1]))];
}

function toSummary(template: TemplateDocument): TemplateSummary {
  return {
    id: template._id.toString(),
    name: template.name,
    type: template.type,
    subject: template.subject,
    body: template.body,
    variables: template.variables ?? [],
    isApproved: template.isApproved,
    language: template.language,
    createdAt:
      (template as { createdAt?: Date }).createdAt?.toISOString() ?? new Date().toISOString(),
  };
}
