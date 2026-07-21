import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model, Types } from "mongoose";
import {
  AnalyticsOverview,
  AnalyticsTrends,
  ConversionMetrics,
  DealStatus,
  FunnelStageMetric,
  LeadStatus,
  LostReasonItem,
  PipelineFunnel,
  SourceBreakdownItem,
  TrendPoint,
} from "@leadbox/shared";
import { Lead } from "../../database/schemas/lead.schema";
import { Deal } from "../../database/schemas/deal.schema";
import { Customer } from "../../database/schemas/customer.schema";
import { Pipeline, PipelineDocument } from "../../database/schemas/pipeline.schema";
import { Stage, StageDocument } from "../../database/schemas/stage.schema";
import { AnalyticsQueryDto } from "./dto/analytics.dto";

/** Aggregations skip Mongoose casting — always match ObjectId fields as ObjectIds. */
function tenantMatch(organizationId: string) {
  return { organizationId: new Types.ObjectId(organizationId), deletedAt: null };
}

@Injectable()
export class AnalyticsService {
  constructor(
    @InjectModel(Lead.name) private readonly leadModel: Model<Lead>,
    @InjectModel(Deal.name) private readonly dealModel: Model<Deal>,
    @InjectModel(Customer.name) private readonly customerModel: Model<Customer>,
    @InjectModel(Pipeline.name) private readonly pipelineModel: Model<Pipeline>,
    @InjectModel(Stage.name) private readonly stageModel: Model<Stage>,
  ) {}

  async getOverview(organizationId: string): Promise<AnalyticsOverview> {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const base = tenantMatch(organizationId);

    const [
      totalLeads,
      openLeads,
      convertedLeads,
      totalDeals,
      openDeals,
      wonDeals,
      lostDeals,
      openValueAgg,
      wonValueAgg,
      totalCustomers,
    ] = await Promise.all([
      this.leadModel.countDocuments(base),
      this.leadModel.countDocuments({
        ...base,
        status: { $nin: [LeadStatus.WON, LeadStatus.LOST] },
      }),
      this.leadModel.countDocuments({ ...base, convertedAt: { $ne: null } }),
      this.dealModel.countDocuments(base),
      this.dealModel.countDocuments({ ...base, status: DealStatus.OPEN }),
      this.dealModel.countDocuments({ ...base, status: DealStatus.WON }),
      this.dealModel.countDocuments({ ...base, status: DealStatus.LOST }),
      this.dealModel.aggregate<{ total: number }>([
        { $match: { ...base, status: DealStatus.OPEN } },
        { $group: { _id: null, total: { $sum: "$value" } } },
      ]),
      this.dealModel.aggregate<{ total: number }>([
        {
          $match: {
            ...base,
            status: DealStatus.WON,
            closedAt: { $gte: monthStart },
          },
        },
        { $group: { _id: null, total: { $sum: "$value" } } },
      ]),
      this.customerModel.countDocuments(base),
    ]);

    const closedDeals = wonDeals + lostDeals;

    return {
      totalLeads,
      openLeads,
      convertedLeads,
      leadConversionRate: rate(convertedLeads, totalLeads),
      totalDeals,
      openDeals,
      wonDeals,
      dealWinRate: rate(wonDeals, closedDeals),
      openPipelineValue: openValueAgg[0]?.total ?? 0,
      wonValueThisMonth: wonValueAgg[0]?.total ?? 0,
      totalCustomers,
    };
  }

  async getFunnel(organizationId: string, query: AnalyticsQueryDto): Promise<PipelineFunnel> {
    const entity = query.entity ?? "leads";
    const pipeline = await this.resolvePipeline(organizationId, query.pipelineId);
    const stages = await this.stageModel
      .find({ organizationId, pipelineId: pipeline._id, deletedAt: null })
      .sort({ order: 1 })
      .lean<StageDocument[]>();

    const model = entity === "deals" ? this.dealModel : this.leadModel;
    const grouped = await model.aggregate<{
      _id: string;
      count: number;
      value: number;
    }>([
      {
        $match: {
          ...tenantMatch(organizationId),
          pipelineId: pipeline._id,
        },
      },
      {
        $group: {
          _id: "$stageId",
          count: { $sum: 1 },
          value: { $sum: { $ifNull: ["$value", 0] } },
        },
      },
    ]);

    const byStage = new Map(grouped.map((g) => [String(g._id), g]));
    const stageMetrics: FunnelStageMetric[] = stages.map((stage) => {
      const row = byStage.get(String(stage._id));
      return {
        stageId: String(stage._id),
        stageName: stage.name,
        order: stage.order,
        color: stage.color,
        count: row?.count ?? 0,
        value: row?.value ?? 0,
      };
    });

    return {
      pipelineId: String(pipeline._id),
      pipelineName: pipeline.name,
      entity,
      stages: stageMetrics,
      total: stageMetrics.reduce((sum, s) => sum + s.count, 0),
    };
  }

  async getConversion(organizationId: string): Promise<ConversionMetrics> {
    const base = tenantMatch(organizationId);

    const [
      totalLeads,
      convertedLeads,
      leadsWithDeals,
      wonDeals,
      lostDeals,
      convertDurations,
      closeDurations,
    ] = await Promise.all([
      this.leadModel.countDocuments(base),
      this.leadModel.countDocuments({ ...base, convertedAt: { $ne: null } }),
      this.leadModel.countDocuments({ ...base, convertedDealId: { $ne: null } }),
      this.dealModel.countDocuments({ ...base, status: DealStatus.WON }),
      this.dealModel.countDocuments({ ...base, status: DealStatus.LOST }),
      this.leadModel.aggregate<{ avgMs: number }>([
        { $match: { ...base, convertedAt: { $ne: null }, createdAt: { $ne: null } } },
        {
          $group: {
            _id: null,
            avgMs: { $avg: { $subtract: ["$convertedAt", "$createdAt"] } },
          },
        },
      ]),
      this.dealModel.aggregate<{ avgMs: number }>([
        {
          $match: {
            ...base,
            status: { $in: [DealStatus.WON, DealStatus.LOST] },
            closedAt: { $ne: null },
            createdAt: { $ne: null },
          },
        },
        {
          $group: {
            _id: null,
            avgMs: { $avg: { $subtract: ["$closedAt", "$createdAt"] } },
          },
        },
      ]),
    ]);

    const totalClosedDeals = wonDeals + lostDeals;

    return {
      totalLeads,
      convertedLeads,
      leadToCustomerRate: rate(convertedLeads, totalLeads),
      leadsWithDeals,
      leadToDealRate: rate(leadsWithDeals, totalLeads),
      totalClosedDeals,
      wonDeals,
      lostDeals,
      dealWinRate: rate(wonDeals, totalClosedDeals),
      avgDaysToConvert: msToDays(convertDurations[0]?.avgMs),
      avgDaysToClose: msToDays(closeDurations[0]?.avgMs),
    };
  }

  async getBySource(organizationId: string): Promise<SourceBreakdownItem[]> {
    const rows = await this.leadModel.aggregate<{
      _id: string;
      leads: number;
      converted: number;
    }>([
      { $match: tenantMatch(organizationId) },
      {
        $group: {
          _id: "$source",
          leads: { $sum: 1 },
          converted: {
            $sum: { $cond: [{ $ne: ["$convertedAt", null] }, 1, 0] },
          },
        },
      },
      { $sort: { leads: -1 } },
    ]);

    return rows.map((row) => ({
      source: row._id || "unknown",
      leads: row.leads,
      converted: row.converted,
      conversionRate: rate(row.converted, row.leads),
    }));
  }

  async getLostReasons(organizationId: string): Promise<LostReasonItem[]> {
    const rows = await this.dealModel.aggregate<{ _id: string | null; count: number }>([
      {
        $match: {
          ...tenantMatch(organizationId),
          status: DealStatus.LOST,
        },
      },
      {
        $group: {
          _id: { $ifNull: ["$lostReason", "Unspecified"] },
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]);

    return rows.map((row) => ({
      reason: row._id || "Unspecified",
      count: row.count,
    }));
  }

  async getTrends(organizationId: string, query: AnalyticsQueryDto): Promise<AnalyticsTrends> {
    const periodDays = query.days ?? 30;
    const start = startOfDay(addDays(new Date(), -(periodDays - 1)));

    const [created, converted, closed] = await Promise.all([
      this.leadModel.aggregate<{ _id: string; count: number }>([
        {
          $match: {
            ...tenantMatch(organizationId),
            createdAt: { $gte: start },
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
            count: { $sum: 1 },
          },
        },
      ]),
      this.leadModel.aggregate<{ _id: string; count: number }>([
        {
          $match: {
            ...tenantMatch(organizationId),
            convertedAt: { $gte: start },
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$convertedAt" } },
            count: { $sum: 1 },
          },
        },
      ]),
      this.dealModel.aggregate<{ _id: { day: string; status: string }; count: number }>([
        {
          $match: {
            ...tenantMatch(organizationId),
            status: { $in: [DealStatus.WON, DealStatus.LOST] },
            closedAt: { $gte: start },
          },
        },
        {
          $group: {
            _id: {
              day: { $dateToString: { format: "%Y-%m-%d", date: "$closedAt" } },
              status: "$status",
            },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const createdMap = new Map(created.map((r) => [r._id, r.count]));
    const convertedMap = new Map(converted.map((r) => [r._id, r.count]));
    const wonMap = new Map<string, number>();
    const lostMap = new Map<string, number>();
    for (const row of closed) {
      if (row._id.status === DealStatus.WON) wonMap.set(row._id.day, row.count);
      if (row._id.status === DealStatus.LOST) lostMap.set(row._id.day, row.count);
    }

    const points: TrendPoint[] = [];
    for (let i = 0; i < periodDays; i++) {
      const date = formatDate(addDays(start, i));
      points.push({
        date,
        leadsCreated: createdMap.get(date) ?? 0,
        leadsConverted: convertedMap.get(date) ?? 0,
        dealsWon: wonMap.get(date) ?? 0,
        dealsLost: lostMap.get(date) ?? 0,
      });
    }

    return { periodDays, points };
  }

  private async resolvePipeline(
    organizationId: string,
    pipelineId?: string,
  ): Promise<PipelineDocument> {
    const filter = pipelineId
      ? { _id: pipelineId, organizationId, deletedAt: null }
      : { organizationId, deletedAt: null, isDefault: true };

    let pipeline = await this.pipelineModel.findOne(filter).lean<PipelineDocument>();
    if (!pipeline && !pipelineId) {
      pipeline = await this.pipelineModel
        .findOne({ organizationId, deletedAt: null })
        .sort({ order: 1 })
        .lean<PipelineDocument>();
    }
    if (!pipeline) throw new NotFoundException("Pipeline not found");
    return pipeline;
  }
}

function rate(numerator: number, denominator: number): number {
  if (!denominator) return 0;
  return Math.round((numerator / denominator) * 1000) / 10;
}

function msToDays(ms: number | undefined): number | null {
  if (ms == null || Number.isNaN(ms)) return null;
  return Math.round((ms / (1000 * 60 * 60 * 24)) * 10) / 10;
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function formatDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
