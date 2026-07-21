import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { FilterQuery, Model, Types } from "mongoose";
import {
  ActivityType,
  DealBoard,
  DealListResponse,
  DealMetrics,
  DealStatus,
  DealSummary,
  PipelineSummary,
  StageSummary,
} from "@leadbox/shared";
import { Deal, DealDocument } from "../../database/schemas/deal.schema";
import { Customer } from "../../database/schemas/customer.schema";
import { Pipeline, PipelineDocument } from "../../database/schemas/pipeline.schema";
import { Stage, StageDocument } from "../../database/schemas/stage.schema";
import { User } from "../../database/schemas/user.schema";
import { TenantScopedRepository } from "../../common/tenant/tenant-scoped.repository";
import {
  CreateDealDto,
  DealListQueryDto,
  LoseDealDto,
  MoveDealStageDto,
  UpdateDealDto,
} from "./dto/deal.dto";
import { DealActivityService } from "./services/deal-activity.service";

@Injectable()
export class DealsService {
  constructor(
    @InjectModel(Deal.name) private readonly dealModel: Model<Deal>,
    @InjectModel(Customer.name) private readonly customerModel: Model<Customer>,
    @InjectModel(Pipeline.name) private readonly pipelineModel: Model<Pipeline>,
    @InjectModel(Stage.name) private readonly stageModel: Model<Stage>,
    @InjectModel(User.name) private readonly userModel: Model<User>,
    private readonly dealActivity: DealActivityService,
  ) {}

  async list(organizationId: string, query: DealListQueryDto): Promise<DealListResponse> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 50;
    const filter: FilterQuery<Deal> = { organizationId, deletedAt: null };

    if (query.status) filter.status = query.status;
    if (query.stageId) filter.stageId = query.stageId;
    if (query.pipelineId) filter.pipelineId = query.pipelineId;
    if (query.customerId) filter.customerId = query.customerId;
    if (query.assignedTo) filter.assignedTo = query.assignedTo;
    if (query.search?.trim()) {
      filter.title = { $regex: query.search.trim(), $options: "i" };
    }

    const [items, total] = await Promise.all([
      this.dealModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean<DealDocument[]>(),
      this.dealModel.countDocuments(filter),
    ]);

    return {
      items: await this.enrichDeals(organizationId, items),
      total,
      page,
      limit,
    };
  }

  async getMetrics(organizationId: string): Promise<DealMetrics> {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const [totalDeals, openPipeline, wonThisMonth, openValueAgg] = await Promise.all([
      this.dealModel.countDocuments({ organizationId, deletedAt: null }),
      this.dealModel.countDocuments({
        organizationId,
        deletedAt: null,
        status: DealStatus.OPEN,
      }),
      this.dealModel.countDocuments({
        organizationId,
        deletedAt: null,
        status: DealStatus.WON,
        closedAt: { $gte: monthStart },
      }),
      this.dealModel.aggregate<{ total: number }>([
        {
          $match: {
            organizationId: new Types.ObjectId(organizationId),
            deletedAt: null,
            status: DealStatus.OPEN,
          },
        },
        { $group: { _id: null, total: { $sum: "$value" } } },
      ]),
    ]);

    return {
      totalDeals,
      openPipeline,
      wonThisMonth,
      openValue: openValueAgg[0]?.total ?? 0,
    };
  }

  async getById(organizationId: string, dealId: string): Promise<DealSummary> {
    const repo = new TenantScopedRepository(this.dealModel, organizationId);
    const deal = await repo.findById(dealId).lean<DealDocument>();
    if (!deal) throw new NotFoundException("Deal not found");
    const [summary] = await this.enrichDeals(organizationId, [deal]);
    return summary;
  }

  async create(
    organizationId: string,
    dto: CreateDealDto,
    actorId: string,
  ): Promise<DealSummary> {
    const customer = await this.customerModel.findOne({
      _id: dto.customerId,
      organizationId,
      deletedAt: null,
    });
    if (!customer) throw new NotFoundException("Customer not found");

    const stage = await this.stageModel.findOne({
      _id: dto.stageId,
      organizationId,
      pipelineId: dto.pipelineId,
      deletedAt: null,
    });
    if (!stage) throw new NotFoundException("Stage not found");

    const deal = await this.dealModel.create({
      organizationId,
      customerId: dto.customerId,
      leadId: dto.leadId,
      pipelineId: dto.pipelineId,
      stageId: dto.stageId,
      title: dto.title.trim(),
      value: dto.value,
      status: DealStatus.OPEN,
      probability: stage.probability,
      assignedTo: dto.assignedTo,
      expectedCloseDate: dto.expectedCloseDate ? new Date(dto.expectedCloseDate) : undefined,
    });

    await this.dealActivity.record({
      organizationId,
      type: ActivityType.DEAL_CREATED,
      actorId,
      dealId: deal._id.toString(),
      customerId: dto.customerId,
      leadId: dto.leadId,
      metadata: { title: deal.title, value: deal.value },
    });

    return this.getById(organizationId, deal._id.toString());
  }

  async update(
    organizationId: string,
    dealId: string,
    dto: UpdateDealDto,
  ): Promise<DealSummary> {
    const repo = new TenantScopedRepository(this.dealModel, organizationId);
    const deal = await repo.findById(dealId);
    if (!deal) throw new NotFoundException("Deal not found");
    if (deal.status !== DealStatus.OPEN) {
      throw new BadRequestException("Only open deals can be updated");
    }

    if (dto.title) deal.title = dto.title.trim();
    if (dto.value !== undefined) deal.value = dto.value;
    if (dto.assignedTo !== undefined) deal.assignedTo = dto.assignedTo;
    if (dto.expectedCloseDate !== undefined) {
      deal.expectedCloseDate = dto.expectedCloseDate ? new Date(dto.expectedCloseDate) : undefined;
    }

    await deal.save();
    return this.getById(organizationId, dealId);
  }

  async remove(organizationId: string, dealId: string): Promise<void> {
    const repo = new TenantScopedRepository(this.dealModel, organizationId);
    const deal = await repo.findById(dealId);
    if (!deal) throw new NotFoundException("Deal not found");
    await this.dealModel.updateOne(
      { _id: deal._id, organizationId },
      { deletedAt: new Date() },
    );
  }

  async moveStage(
    organizationId: string,
    dealId: string,
    dto: MoveDealStageDto,
    actorId: string,
  ): Promise<DealSummary> {
    const repo = new TenantScopedRepository(this.dealModel, organizationId);
    const deal = await repo.findById(dealId);
    if (!deal) throw new NotFoundException("Deal not found");
    if (deal.status !== DealStatus.OPEN) {
      throw new BadRequestException("Only open deals can be moved");
    }

    const stage = await this.stageModel.findOne({
      _id: dto.stageId,
      organizationId,
      pipelineId: deal.pipelineId,
      deletedAt: null,
    });
    if (!stage) throw new NotFoundException("Stage not found");

    deal.stageId = dto.stageId;
    deal.probability = stage.probability;
    await deal.save();

    return this.getById(organizationId, dealId);
  }

  async markWon(organizationId: string, dealId: string, actorId: string): Promise<DealSummary> {
    const repo = new TenantScopedRepository(this.dealModel, organizationId);
    const deal = await repo.findById(dealId);
    if (!deal) throw new NotFoundException("Deal not found");
    if (deal.status !== DealStatus.OPEN) {
      throw new BadRequestException("Deal is already closed");
    }

    const wonStage = await this.stageModel.findOne({
      organizationId,
      pipelineId: deal.pipelineId,
      name: /^won$/i,
      deletedAt: null,
    });

    deal.status = DealStatus.WON;
    deal.closedAt = new Date();
    deal.probability = 100;
    if (wonStage) deal.stageId = wonStage._id.toString();
    await deal.save();

    await this.customerModel.updateOne(
      { _id: deal.customerId, organizationId },
      { $inc: { lifetimeValue: deal.value } },
    );

    await this.dealActivity.record({
      organizationId,
      type: ActivityType.DEAL_WON,
      actorId,
      dealId: deal._id.toString(),
      customerId: deal.customerId?.toString(),
      metadata: { value: deal.value },
    });

    return this.getById(organizationId, dealId);
  }

  async markLost(
    organizationId: string,
    dealId: string,
    dto: LoseDealDto,
    actorId: string,
  ): Promise<DealSummary> {
    const repo = new TenantScopedRepository(this.dealModel, organizationId);
    const deal = await repo.findById(dealId);
    if (!deal) throw new NotFoundException("Deal not found");
    if (deal.status !== DealStatus.OPEN) {
      throw new BadRequestException("Deal is already closed");
    }

    const lostStage = await this.stageModel.findOne({
      organizationId,
      pipelineId: deal.pipelineId,
      name: /^lost$/i,
      deletedAt: null,
    });

    deal.status = DealStatus.LOST;
    deal.closedAt = new Date();
    deal.probability = 0;
    deal.lostReason = dto.lostReason?.trim();
    if (lostStage) deal.stageId = lostStage._id.toString();
    await deal.save();

    await this.dealActivity.record({
      organizationId,
      type: ActivityType.DEAL_LOST,
      actorId,
      dealId: deal._id.toString(),
      customerId: deal.customerId?.toString(),
      metadata: { lostReason: deal.lostReason },
    });

    return this.getById(organizationId, dealId);
  }

  async getBoard(organizationId: string, pipelineId: string): Promise<DealBoard> {
    const repo = new TenantScopedRepository(this.pipelineModel, organizationId);
    const pipeline = await repo.findById(pipelineId).lean<PipelineDocument>();
    if (!pipeline) throw new NotFoundException("Pipeline not found");

    const stages = await this.stageModel
      .find({ organizationId, pipelineId, deletedAt: null })
      .sort({ order: 1 })
      .lean<StageDocument[]>();

    const deals = await this.dealModel
      .find({ organizationId, pipelineId, deletedAt: null })
      .sort({ createdAt: -1 })
      .lean<DealDocument[]>();

    const enriched = await this.enrichDeals(organizationId, deals);
    const dealsByStage = new Map<string, DealSummary[]>();

    for (const deal of enriched) {
      const stageId = deal.stageId ?? "unassigned";
      const bucket = dealsByStage.get(stageId) ?? [];
      bucket.push(deal);
      dealsByStage.set(stageId, bucket);
    }

    return {
      pipeline: toPipelineSummary(pipeline),
      stages: stages.map((stage) => ({
        ...toStageSummary(stage),
        deals: dealsByStage.get(stage._id.toString()) ?? [],
      })),
    };
  }

  async enrichDeals(organizationId: string, deals: DealDocument[]): Promise<DealSummary[]> {
    if (deals.length === 0) return [];

    const customerIds = [...new Set(deals.map((d) => d.customerId?.toString()).filter(Boolean))];
    const assigneeIds = deals.map((d) => d.assignedTo).filter(Boolean) as string[];

    const [customers, users] = await Promise.all([
      this.customerModel.find({ _id: { $in: customerIds }, organizationId }).lean(),
      this.userModel.find({ _id: { $in: assigneeIds }, organizationId }).lean(),
    ]);

    const customerMap = new Map(customers.map((c) => [c._id.toString(), c.name]));
    const userMap = new Map(users.map((u) => [u._id.toString(), `${u.firstName} ${u.lastName}`.trim()]));

    return deals.map((deal) => toDealSummary(
      deal,
      customerMap.get(deal.customerId?.toString() ?? ""),
      userMap.get(deal.assignedTo?.toString() ?? ""),
    ));
  }
}

function toPipelineSummary(pipeline: PipelineDocument): PipelineSummary {
  return {
    id: pipeline._id.toString(),
    name: pipeline.name,
    description: pipeline.description,
    isDefault: pipeline.isDefault,
    order: pipeline.order,
  };
}

function toStageSummary(stage: StageDocument): StageSummary {
  return {
    id: stage._id.toString(),
    pipelineId: stage.pipelineId.toString(),
    name: stage.name,
    order: stage.order,
    probability: stage.probability,
    color: stage.color,
  };
}

function toDealSummary(
  deal: DealDocument,
  customerName?: string,
  assignedToName?: string,
): DealSummary {
  return {
    id: deal._id.toString(),
    customerId: deal.customerId.toString(),
    customerName: customerName || undefined,
    leadId: deal.leadId?.toString(),
    pipelineId: deal.pipelineId.toString(),
    stageId: deal.stageId.toString(),
    title: deal.title,
    value: deal.value,
    currency: deal.currency,
    status: deal.status,
    probability: deal.probability,
    assignedTo: deal.assignedTo?.toString(),
    assignedToName: assignedToName || undefined,
    expectedCloseDate: deal.expectedCloseDate?.toISOString(),
    closedAt: deal.closedAt?.toISOString(),
    lostReason: deal.lostReason,
    createdAt: (deal as { createdAt?: Date }).createdAt?.toISOString() ?? new Date().toISOString(),
  };
}
