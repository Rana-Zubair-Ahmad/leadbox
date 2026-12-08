import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { FilterQuery, Model } from "mongoose";
import {
  ActivitySummary,
  ActivityType,
  ContactSummary,
  ConvertLeadResult,
  CustomerSummary,
  DealStatus,
  LeadListResponse,
  LeadMetrics,
  LeadStatus,
  LeadSummary,
  NoteSummary,
} from "@leadbox/shared";
import { Lead, LeadDocument } from "../../database/schemas/lead.schema";
import { Note, NoteDocument } from "../../database/schemas/note.schema";
import { Activity, ActivityDocument } from "../../database/schemas/activity.schema";
import { Settings } from "../../database/schemas/settings.schema";
import { User } from "../../database/schemas/user.schema";
import { Customer, CustomerDocument } from "../../database/schemas/customer.schema";
import { Contact, ContactDocument } from "../../database/schemas/contact.schema";
import { Deal } from "../../database/schemas/deal.schema";
import { Stage } from "../../database/schemas/stage.schema";
import { TenantScopedRepository } from "../../common/tenant/tenant-scoped.repository";
import {
  AssignLeadDto,
  ConvertLeadDto,
  CreateLeadDto,
  CreateNoteDto,
  LeadListQueryDto,
  MoveStageDto,
  UpdateLeadDto,
} from "./dto/lead.dto";
import { LeadActivityService } from "./services/lead-activity.service";

@Injectable()
export class LeadsService {
  constructor(
    @InjectModel(Lead.name) private readonly leadModel: Model<Lead>,
    @InjectModel(Note.name) private readonly noteModel: Model<Note>,
    @InjectModel(Activity.name) private readonly activityModel: Model<Activity>,
    @InjectModel(Settings.name) private readonly settingsModel: Model<Settings>,
    @InjectModel(User.name) private readonly userModel: Model<User>,
    @InjectModel(Customer.name) private readonly customerModel: Model<Customer>,
    @InjectModel(Contact.name) private readonly contactModel: Model<Contact>,
    @InjectModel(Deal.name) private readonly dealModel: Model<Deal>,
    @InjectModel(Stage.name) private readonly stageModel: Model<Stage>,
    private readonly leadActivity: LeadActivityService,
  ) {}

  async list(organizationId: string, query: LeadListQueryDto): Promise<LeadListResponse> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 50;
    const filter: FilterQuery<Lead> = { organizationId, deletedAt: null };

    if (query.status) filter.status = query.status;
    if (query.stageId) filter.stageId = query.stageId;
    if (query.pipelineId) filter.pipelineId = query.pipelineId;
    if (query.assignedTo) filter.assignedTo = query.assignedTo;
    if (query.search?.trim()) {
      filter.$text = { $search: query.search.trim() };
    }

    const [items, total] = await Promise.all([
      this.leadModel
        .find(filter)
        .sort(query.search ? { score: { $meta: "textScore" } } : { createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean<LeadDocument[]>(),
      this.leadModel.countDocuments(filter),
    ]);

    return {
      items: await this.enrichLeads(organizationId, items),
      total,
      page,
      limit,
    };
  }

  async getMetrics(organizationId: string): Promise<LeadMetrics> {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const [totalLeads, openPipeline, wonThisMonth, overdueFollowUps] = await Promise.all([
      this.leadModel.countDocuments({ organizationId, deletedAt: null }),
      this.leadModel.countDocuments({
        organizationId,
        deletedAt: null,
        status: { $nin: [LeadStatus.WON, LeadStatus.LOST] },
      }),
      this.leadModel.countDocuments({
        organizationId,
        deletedAt: null,
        status: LeadStatus.WON,
        updatedAt: { $gte: monthStart },
      }),
      this.leadModel.countDocuments({
        organizationId,
        deletedAt: null,
        nextFollowUpAt: { $lt: now, $ne: null },
      }),
    ]);

    return { totalLeads, openPipeline, wonThisMonth, overdueFollowUps };
  }

  async getById(organizationId: string, leadId: string): Promise<LeadSummary> {
    const repo = new TenantScopedRepository(this.leadModel, organizationId);
    const lead = await repo.findById(leadId).lean<LeadDocument>();
    if (!lead) throw new NotFoundException("Lead not found");
    const [summary] = await this.enrichLeads(organizationId, [lead]);
    return summary;
  }

  async create(
    organizationId: string,
    dto: CreateLeadDto,
    actorId: string,
  ): Promise<LeadSummary> {
    const defaults = await this.settingsModel.findOne({ organizationId }).lean();
    const leadDefaults = defaults?.leadDefaults;

    const lead = await this.leadModel.create({
      organizationId,
      firstName: dto.firstName.trim(),
      lastName: dto.lastName?.trim(),
      email: dto.email?.toLowerCase().trim(),
      phone: dto.phone?.trim(),
      company: dto.company?.trim(),
      source: dto.source ?? leadDefaults?.source,
      priority: dto.priority,
      pipelineId: dto.pipelineId ?? leadDefaults?.pipelineId,
      stageId: dto.stageId ?? leadDefaults?.stageId,
      assignedTo: dto.assignedTo ?? leadDefaults?.assignTo,
      teamId: dto.teamId,
      value: dto.value,
    });

    await this.leadActivity.record({
      organizationId,
      type: ActivityType.LEAD_CREATED,
      actorId,
      leadId: lead._id.toString(),
      metadata: { source: lead.source },
    });

    return this.getById(organizationId, lead._id.toString());
  }

  async update(
    organizationId: string,
    leadId: string,
    dto: UpdateLeadDto,
    actorId: string,
  ): Promise<LeadSummary> {
    const repo = new TenantScopedRepository(this.leadModel, organizationId);
    const lead = await repo.findById(leadId);
    if (!lead) throw new NotFoundException("Lead not found");

    const changes: string[] = [];
    if (dto.firstName) { lead.firstName = dto.firstName.trim(); changes.push("firstName"); }
    if (dto.lastName !== undefined) { lead.lastName = dto.lastName?.trim(); changes.push("lastName"); }
    if (dto.email !== undefined) { lead.email = dto.email?.toLowerCase().trim(); changes.push("email"); }
    if (dto.phone !== undefined) { lead.phone = dto.phone?.trim(); changes.push("phone"); }
    if (dto.company !== undefined) { lead.company = dto.company?.trim(); changes.push("company"); }
    if (dto.source) { lead.source = dto.source; changes.push("source"); }
    if (dto.status) { lead.status = dto.status; changes.push("status"); }
    if (dto.priority) { lead.priority = dto.priority; changes.push("priority"); }
    if (dto.score !== undefined) { lead.score = dto.score; changes.push("score"); }
    if (dto.value !== undefined) { lead.value = dto.value; changes.push("value"); }

    await lead.save();

    if (changes.length > 0) {
      await this.leadActivity.record({
        organizationId,
        type: ActivityType.LEAD_UPDATED,
        actorId,
        leadId: lead._id.toString(),
        metadata: { fields: changes },
      });
    }

    return this.getById(organizationId, leadId);
  }

  async remove(organizationId: string, leadId: string): Promise<void> {
    const repo = new TenantScopedRepository(this.leadModel, organizationId);
    const lead = await repo.findById(leadId);
    if (!lead) throw new NotFoundException("Lead not found");
    await this.leadModel.updateOne(
      { _id: lead._id, organizationId },
      { deletedAt: new Date() },
    );
  }

  async assign(
    organizationId: string,
    leadId: string,
    dto: AssignLeadDto,
    actorId: string,
  ): Promise<LeadSummary> {
    const repo = new TenantScopedRepository(this.leadModel, organizationId);
    const lead = await repo.findById(leadId);
    if (!lead) throw new NotFoundException("Lead not found");

    if (dto.assignedTo !== undefined) lead.assignedTo = dto.assignedTo;
    if (dto.teamId !== undefined) lead.teamId = dto.teamId;
    await lead.save();

    await this.leadActivity.record({
      organizationId,
      type: ActivityType.LEAD_ASSIGNED,
      actorId,
      leadId: lead._id.toString(),
      metadata: { assignedTo: dto.assignedTo, teamId: dto.teamId },
    });

    return this.getById(organizationId, leadId);
  }

  async moveStage(
    organizationId: string,
    leadId: string,
    dto: MoveStageDto,
    actorId: string,
  ): Promise<LeadSummary> {
    const repo = new TenantScopedRepository(this.leadModel, organizationId);
    const lead = await repo.findById(leadId);
    if (!lead) throw new NotFoundException("Lead not found");

    const fromStageId = lead.stageId?.toString();
    lead.stageId = dto.stageId;
    await lead.save();

    await this.leadActivity.record({
      organizationId,
      type: ActivityType.LEAD_STATUS_CHANGED,
      actorId,
      leadId: lead._id.toString(),
      metadata: { fromStageId, toStageId: dto.stageId },
    });

    return this.getById(organizationId, leadId);
  }

  async convert(
    organizationId: string,
    leadId: string,
    dto: ConvertLeadDto,
    actorId: string,
  ): Promise<ConvertLeadResult> {
    const repo = new TenantScopedRepository(this.leadModel, organizationId);
    const lead = await repo.findById(leadId);
    if (!lead) throw new NotFoundException("Lead not found");
    if (lead.convertedCustomerId) {
      throw new BadRequestException("Lead has already been converted");
    }

    const customerName =
      lead.company?.trim() ||
      [lead.firstName, lead.lastName].filter(Boolean).join(" ").trim() ||
      lead.firstName;

    const customer = await this.customerModel.create({
      organizationId,
      name: customerName,
      email: lead.email,
      phone: lead.phone,
      assignedTo: lead.assignedTo,
      leadId: lead._id.toString(),
      lifetimeValue: lead.value ?? 0,
      currency: lead.currency,
      tags: lead.tags ?? [],
    });

    const contact = await this.contactModel.create({
      organizationId,
      customerId: customer._id.toString(),
      leadId: lead._id.toString(),
      firstName: lead.firstName,
      lastName: lead.lastName,
      email: lead.email,
      phone: lead.phone,
      title: lead.title,
      isPrimary: true,
    });

    let dealId: string | undefined;
    const shouldCreateDeal = dto.createDeal ?? Boolean(lead.value && lead.pipelineId && lead.stageId);

    if (shouldCreateDeal && lead.pipelineId && lead.stageId) {
      const stage = await this.stageModel.findOne({
        _id: lead.stageId,
        organizationId,
        pipelineId: lead.pipelineId,
      });
      const deal = await this.dealModel.create({
        organizationId,
        customerId: customer._id.toString(),
        leadId: lead._id.toString(),
        pipelineId: lead.pipelineId,
        stageId: lead.stageId,
        title: dto.dealTitle?.trim() || `${customerName} — Deal`,
        value: lead.value ?? 0,
        currency: lead.currency,
        status: DealStatus.OPEN,
        probability: stage?.probability ?? 0,
        assignedTo: lead.assignedTo,
      });
      dealId = deal._id.toString();
      lead.convertedDealId = dealId;
    }

    const now = new Date();
    lead.convertedCustomerId = customer._id.toString();
    lead.convertedAt = now;
    lead.status = LeadStatus.WON;
    await lead.save();

    await this.leadActivity.record({
      organizationId,
      type: ActivityType.LEAD_CONVERTED,
      actorId,
      leadId: lead._id.toString(),
      customerId: customer._id.toString(),
      dealId,
      metadata: {
        customerId: customer._id.toString(),
        contactId: contact._id.toString(),
        dealId,
      },
    });

    return {
      leadId: lead._id.toString(),
      customer: toCustomerSummary(customer),
      contact: toContactSummary(contact),
      dealId,
    };
  }

  async listActivities(organizationId: string, leadId: string): Promise<ActivitySummary[]> {
    await this.getById(organizationId, leadId);

    const activities = await this.activityModel
      .find({ organizationId, leadId })
      .sort({ createdAt: -1 })
      .lean<ActivityDocument[]>();

    const actorIds = activities.map((a) => a.actorId).filter(Boolean) as string[];
    const users = await this.userModel.find({ _id: { $in: actorIds } }).lean();
    const userMap = new Map(users.map((u) => [u._id.toString(), `${u.firstName} ${u.lastName}`.trim()]));

    return activities.map((a) => ({
      id: a._id.toString(),
      type: a.type,
      actorId: a.actorId?.toString(),
      actorName: a.actorId ? userMap.get(a.actorId.toString()) : undefined,
      leadId: a.leadId?.toString(),
      metadata: a.metadata ?? {},
      createdAt: (a as { createdAt?: Date }).createdAt?.toISOString() ?? new Date().toISOString(),
    }));
  }

  async listNotes(organizationId: string, leadId: string): Promise<NoteSummary[]> {
    await this.getById(organizationId, leadId);

    const notes = await this.noteModel
      .find({ organizationId, leadId })
      .sort({ isPinned: -1, createdAt: -1 })
      .lean<NoteDocument[]>();

    const authorIds = notes.map((n) => n.authorId.toString());
    const users = await this.userModel.find({ _id: { $in: authorIds } }).lean();
    const userMap = new Map(users.map((u) => [u._id.toString(), `${u.firstName} ${u.lastName}`.trim()]));

    return notes.map((n) => ({
      id: n._id.toString(),
      leadId: n.leadId?.toString(),
      authorId: n.authorId.toString(),
      authorName: userMap.get(n.authorId.toString()),
      content: n.content,
      isPinned: n.isPinned,
      createdAt: (n as { createdAt?: Date }).createdAt?.toISOString() ?? new Date().toISOString(),
    }));
  }

  async createNote(
    organizationId: string,
    leadId: string,
    dto: CreateNoteDto,
    authorId: string,
  ): Promise<NoteSummary> {
    await this.getById(organizationId, leadId);

    const note = await this.noteModel.create({
      organizationId,
      leadId,
      authorId,
      content: dto.content.trim(),
      isPinned: dto.isPinned ?? false,
    });

    await this.leadActivity.record({
      organizationId,
      type: ActivityType.NOTE_ADDED,
      actorId: authorId,
      leadId,
      metadata: { noteId: note._id.toString() },
    });

    const author = await this.userModel.findById(authorId).lean();
    return {
      id: note._id.toString(),
      leadId,
      authorId,
      authorName: author ? `${author.firstName} ${author.lastName}`.trim() : undefined,
      content: note.content,
      isPinned: note.isPinned,
      createdAt: (note as { createdAt?: Date }).createdAt?.toISOString() ?? new Date().toISOString(),
    };
  }

  /** Enrich leads with assignee names for display. */
  async enrichLeads(organizationId: string, leads: LeadDocument[]): Promise<LeadSummary[]> {
    const assigneeIds = leads.map((l) => l.assignedTo).filter(Boolean) as string[];
    const users = await this.userModel.find({ _id: { $in: assigneeIds }, organizationId }).lean();
    const userMap = new Map(users.map((u) => [u._id.toString(), `${u.firstName} ${u.lastName}`.trim()]));

    return leads.map((lead) => toLeadSummary(lead, userMap.get(lead.assignedTo?.toString() ?? "")));
  }
}

function toLeadSummary(lead: LeadDocument, assignedToName?: string): LeadSummary {
  return {
    id: lead._id.toString(),
    firstName: lead.firstName,
    lastName: lead.lastName,
    email: lead.email,
    phone: lead.phone,
    company: lead.company,
    source: lead.source,
    status: lead.status,
    priority: lead.priority,
    pipelineId: lead.pipelineId?.toString(),
    stageId: lead.stageId?.toString(),
    assignedTo: lead.assignedTo?.toString(),
    assignedToName: assignedToName || undefined,
    teamId: lead.teamId?.toString(),
    score: lead.score,
    value: lead.value,
    currency: lead.currency,
    tags: lead.tags ?? [],
    lastContactedAt: lead.lastContactedAt?.toISOString(),
    nextFollowUpAt: lead.nextFollowUpAt?.toISOString(),
    convertedCustomerId: lead.convertedCustomerId?.toString(),
    convertedAt: lead.convertedAt?.toISOString(),
    createdAt: (lead as { createdAt?: Date }).createdAt?.toISOString() ?? new Date().toISOString(),
    intent: lead.intent ?? undefined,
  };
}

function toCustomerSummary(customer: CustomerDocument): CustomerSummary {
  return {
    id: customer._id.toString(),
    name: customer.name,
    email: customer.email,
    phone: customer.phone,
    website: customer.website,
    industry: customer.industry,
    assignedTo: customer.assignedTo?.toString(),
    leadId: customer.leadId?.toString(),
    lifetimeValue: customer.lifetimeValue,
    currency: customer.currency,
    tags: customer.tags ?? [],
    contactCount: 1,
    createdAt: (customer as { createdAt?: Date }).createdAt?.toISOString() ?? new Date().toISOString(),
  };
}

function toContactSummary(contact: ContactDocument): ContactSummary {
  return {
    id: contact._id.toString(),
    customerId: contact.customerId?.toString(),
    leadId: contact.leadId?.toString(),
    firstName: contact.firstName,
    lastName: contact.lastName,
    email: contact.email,
    phone: contact.phone,
    title: contact.title,
    isPrimary: contact.isPrimary,
    createdAt: (contact as { createdAt?: Date }).createdAt?.toISOString() ?? new Date().toISOString(),
  };
}
