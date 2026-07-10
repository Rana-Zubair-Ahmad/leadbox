import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsIn, IsInt, IsMongoId, IsOptional, Max, Min } from "class-validator";
import { Type } from "class-transformer";

export class AnalyticsQueryDto {
  @ApiPropertyOptional({ description: "Pipeline ID (defaults to org default)" })
  @IsOptional()
  @IsMongoId()
  pipelineId?: string;

  @ApiPropertyOptional({ enum: ["leads", "deals"], default: "leads" })
  @IsOptional()
  @IsIn(["leads", "deals"])
  entity?: "leads" | "deals";

  @ApiPropertyOptional({ description: "Trend window in days", default: 30 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(7)
  @Max(90)
  days?: number;
}

export class AnalyticsOverviewDto {
  @ApiProperty() totalLeads!: number;
  @ApiProperty() openLeads!: number;
  @ApiProperty() convertedLeads!: number;
  @ApiProperty() leadConversionRate!: number;
  @ApiProperty() totalDeals!: number;
  @ApiProperty() openDeals!: number;
  @ApiProperty() wonDeals!: number;
  @ApiProperty() dealWinRate!: number;
  @ApiProperty() openPipelineValue!: number;
  @ApiProperty() wonValueThisMonth!: number;
  @ApiProperty() totalCustomers!: number;
}

export class FunnelStageMetricDto {
  @ApiProperty() stageId!: string;
  @ApiProperty() stageName!: string;
  @ApiProperty() order!: number;
  @ApiPropertyOptional() color?: string;
  @ApiProperty() count!: number;
  @ApiProperty() value!: number;
}

export class PipelineFunnelDto {
  @ApiProperty() pipelineId!: string;
  @ApiProperty() pipelineName!: string;
  @ApiProperty({ enum: ["leads", "deals"] }) entity!: "leads" | "deals";
  @ApiProperty({ type: [FunnelStageMetricDto] }) stages!: FunnelStageMetricDto[];
  @ApiProperty() total!: number;
}

export class ConversionMetricsDto {
  @ApiProperty() totalLeads!: number;
  @ApiProperty() convertedLeads!: number;
  @ApiProperty() leadToCustomerRate!: number;
  @ApiProperty() leadsWithDeals!: number;
  @ApiProperty() leadToDealRate!: number;
  @ApiProperty() totalClosedDeals!: number;
  @ApiProperty() wonDeals!: number;
  @ApiProperty() lostDeals!: number;
  @ApiProperty() dealWinRate!: number;
  @ApiPropertyOptional({ nullable: true }) avgDaysToConvert!: number | null;
  @ApiPropertyOptional({ nullable: true }) avgDaysToClose!: number | null;
}

export class SourceBreakdownItemDto {
  @ApiProperty() source!: string;
  @ApiProperty() leads!: number;
  @ApiProperty() converted!: number;
  @ApiProperty() conversionRate!: number;
}

export class LostReasonItemDto {
  @ApiProperty() reason!: string;
  @ApiProperty() count!: number;
}

export class TrendPointDto {
  @ApiProperty() date!: string;
  @ApiProperty() leadsCreated!: number;
  @ApiProperty() leadsConverted!: number;
  @ApiProperty() dealsWon!: number;
  @ApiProperty() dealsLost!: number;
}

export class AnalyticsTrendsDto {
  @ApiProperty() periodDays!: number;
  @ApiProperty({ type: [TrendPointDto] }) points!: TrendPointDto[];
}
