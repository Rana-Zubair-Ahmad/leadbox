/** High-level KPI strip for the analytics overview. */
export interface AnalyticsOverview {
  totalLeads: number;
  openLeads: number;
  convertedLeads: number;
  leadConversionRate: number;
  totalDeals: number;
  openDeals: number;
  wonDeals: number;
  dealWinRate: number;
  openPipelineValue: number;
  wonValueThisMonth: number;
  totalCustomers: number;
}

/** One stage in a lead or deal funnel. */
export interface FunnelStageMetric {
  stageId: string;
  stageName: string;
  order: number;
  color?: string;
  count: number;
  value: number;
}

/** Pipeline funnel — stage distribution for leads or deals. */
export interface PipelineFunnel {
  pipelineId: string;
  pipelineName: string;
  entity: "leads" | "deals";
  stages: FunnelStageMetric[];
  total: number;
}

/** Conversion and close-rate metrics. */
export interface ConversionMetrics {
  totalLeads: number;
  convertedLeads: number;
  leadToCustomerRate: number;
  leadsWithDeals: number;
  leadToDealRate: number;
  totalClosedDeals: number;
  wonDeals: number;
  lostDeals: number;
  dealWinRate: number;
  avgDaysToConvert: number | null;
  avgDaysToClose: number | null;
}

/** Leads grouped by acquisition source. */
export interface SourceBreakdownItem {
  source: string;
  leads: number;
  converted: number;
  conversionRate: number;
}

/** Top lost reasons for deals. */
export interface LostReasonItem {
  reason: string;
  count: number;
}

/** One day in a trend series. */
export interface TrendPoint {
  date: string;
  leadsCreated: number;
  leadsConverted: number;
  dealsWon: number;
  dealsLost: number;
}

/** Time-series analytics for a date range. */
export interface AnalyticsTrends {
  periodDays: number;
  points: TrendPoint[];
}
