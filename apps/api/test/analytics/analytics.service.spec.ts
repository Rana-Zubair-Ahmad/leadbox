import { NotFoundException } from "@nestjs/common";
import { AnalyticsService } from "../../src/modules/analytics/analytics.service";
import { DealStatus, LeadStatus } from "@leadbox/shared";

const ORG_ID = "507f1f77bcf86cd799439011";
const PIPELINE_ID = "507f1f77bcf86cd799439014";
const STAGE_NEW = "507f1f77bcf86cd799439015";
const STAGE_WON = "507f1f77bcf86cd799439016";

describe("AnalyticsService", () => {
  const leadModel = {
    countDocuments: jest.fn(),
    aggregate: jest.fn(),
  };
  const dealModel = {
    countDocuments: jest.fn(),
    aggregate: jest.fn(),
  };
  const customerModel = { countDocuments: jest.fn() };
  const pipelineModel = { findOne: jest.fn() };
  const stageModel = { find: jest.fn() };

  const service = new AnalyticsService(
    leadModel as never,
    dealModel as never,
    customerModel as never,
    pipelineModel as never,
    stageModel as never,
  );

  beforeEach(() => jest.clearAllMocks());

  it("returns overview KPIs with conversion rates", async () => {
    leadModel.countDocuments
      .mockResolvedValueOnce(10) // total
      .mockResolvedValueOnce(6) // open
      .mockResolvedValueOnce(3); // converted
    dealModel.countDocuments
      .mockResolvedValueOnce(8) // total
      .mockResolvedValueOnce(4) // open
      .mockResolvedValueOnce(3) // won
      .mockResolvedValueOnce(1); // lost
    dealModel.aggregate
      .mockResolvedValueOnce([{ total: 25000 }])
      .mockResolvedValueOnce([{ total: 12000 }]);
    customerModel.countDocuments.mockResolvedValue(5);

    const overview = await service.getOverview(ORG_ID);

    expect(overview.totalLeads).toBe(10);
    expect(overview.leadConversionRate).toBe(30);
    expect(overview.dealWinRate).toBe(75);
    expect(overview.openPipelineValue).toBe(25000);
    expect(overview.wonValueThisMonth).toBe(12000);
    expect(overview.totalCustomers).toBe(5);
  });

  it("builds a lead funnel from stage aggregates", async () => {
    pipelineModel.findOne.mockReturnValue({
      lean: jest.fn().mockResolvedValue({
        _id: PIPELINE_ID,
        name: "Sales Pipeline",
      }),
    });
    stageModel.find.mockReturnValue({
      sort: jest.fn().mockReturnValue({
        lean: jest.fn().mockResolvedValue([
          { _id: STAGE_NEW, name: "New", order: 0, color: "#6366f1" },
          { _id: STAGE_WON, name: "Won", order: 4, color: "#22c55e" },
        ]),
      }),
    });
    leadModel.aggregate.mockResolvedValue([
      { _id: STAGE_NEW, count: 4, value: 10000 },
      { _id: STAGE_WON, count: 1, value: 5000 },
    ]);

    const funnel = await service.getFunnel(ORG_ID, { entity: "leads" });

    expect(funnel.pipelineName).toBe("Sales Pipeline");
    expect(funnel.entity).toBe("leads");
    expect(funnel.total).toBe(5);
    expect(funnel.stages[0]).toMatchObject({
      stageName: "New",
      count: 4,
      value: 10000,
    });
  });

  it("throws when pipeline is missing", async () => {
    pipelineModel.findOne.mockReturnValue({
      lean: jest.fn().mockResolvedValue(null),
    });

    await expect(service.getFunnel(ORG_ID, { pipelineId: PIPELINE_ID })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it("computes conversion metrics", async () => {
    leadModel.countDocuments
      .mockResolvedValueOnce(10)
      .mockResolvedValueOnce(4)
      .mockResolvedValueOnce(3);
    dealModel.countDocuments.mockResolvedValueOnce(2).mockResolvedValueOnce(2);
    leadModel.aggregate.mockResolvedValue([{ avgMs: 5 * 24 * 60 * 60 * 1000 }]);
    dealModel.aggregate.mockResolvedValue([{ avgMs: 10 * 24 * 60 * 60 * 1000 }]);

    const metrics = await service.getConversion(ORG_ID);

    expect(metrics.leadToCustomerRate).toBe(40);
    expect(metrics.dealWinRate).toBe(50);
    expect(metrics.avgDaysToConvert).toBe(5);
    expect(metrics.avgDaysToClose).toBe(10);
    expect(LeadStatus.WON).toBeDefined();
    expect(DealStatus.LOST).toBeDefined();
  });
});
