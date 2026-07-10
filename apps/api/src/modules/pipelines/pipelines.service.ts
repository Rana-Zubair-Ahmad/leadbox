import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { PipelineBoard, PipelineSummary, StageSummary, DealBoard } from "@leadbox/shared";
import { Pipeline, PipelineDocument } from "../../database/schemas/pipeline.schema";
import { Stage, StageDocument } from "../../database/schemas/stage.schema";
import { TenantScopedRepository } from "../../common/tenant/tenant-scoped.repository";
import { DealsService } from "../deals/deals.service";
import { LeadsService } from "../leads/leads.service";
import { Lead, LeadDocument } from "../../database/schemas/lead.schema";

@Injectable()
export class PipelinesService {
  constructor(
    @InjectModel(Pipeline.name) private readonly pipelineModel: Model<Pipeline>,
    @InjectModel(Stage.name) private readonly stageModel: Model<Stage>,
    @InjectModel(Lead.name) private readonly leadModel: Model<Lead>,
    private readonly leadsService: LeadsService,
    private readonly dealsService: DealsService,
  ) {}

  async list(organizationId: string): Promise<PipelineSummary[]> {
    const repo = new TenantScopedRepository(this.pipelineModel, organizationId);
    const pipelines = await repo.find().sort({ order: 1, name: 1 }).lean<PipelineDocument[]>();
    return pipelines.map(toPipelineSummary);
  }

  async getBoard(organizationId: string, pipelineId: string): Promise<PipelineBoard> {
    const repo = new TenantScopedRepository(this.pipelineModel, organizationId);
    const pipeline = await repo.findById(pipelineId).lean<PipelineDocument>();
    if (!pipeline) throw new NotFoundException("Pipeline not found");

    const stages = await this.stageModel
      .find({ organizationId, pipelineId, deletedAt: null })
      .sort({ order: 1 })
      .lean<StageDocument[]>();

    const leads = await this.leadModel
      .find({ organizationId, pipelineId, deletedAt: null })
      .sort({ createdAt: -1 })
      .lean<LeadDocument[]>();

    const enriched = await this.leadsService.enrichLeads(organizationId, leads);
    const leadsByStage = new Map<string, typeof enriched>();

    for (const lead of enriched) {
      const stageId = lead.stageId ?? "unassigned";
      const bucket = leadsByStage.get(stageId) ?? [];
      bucket.push(lead);
      leadsByStage.set(stageId, bucket);
    }

    return {
      pipeline: toPipelineSummary(pipeline),
      stages: stages.map((stage) => ({
        ...toStageSummary(stage),
        leads: leadsByStage.get(stage._id.toString()) ?? [],
      })),
    };
  }

  getDealsBoard(organizationId: string, pipelineId: string): Promise<DealBoard> {
    return this.dealsService.getBoard(organizationId, pipelineId);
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
