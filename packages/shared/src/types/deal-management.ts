import type { DealStatus } from "../enums";
import type { PipelineSummary, StageSummary } from "./lead-management";

/** Deal summary for list and board views. */
export interface DealSummary {
  id: string;
  customerId: string;
  customerName?: string;
  leadId?: string;
  pipelineId: string;
  stageId: string;
  title: string;
  value: number;
  currency: string;
  status: DealStatus;
  probability: number;
  assignedTo?: string;
  assignedToName?: string;
  expectedCloseDate?: string;
  closedAt?: string;
  lostReason?: string;
  createdAt: string;
}

/** Kanban board data — stages with their deals. */
export interface DealBoard {
  pipeline: PipelineSummary;
  stages: Array<StageSummary & { deals: DealSummary[] }>;
}

/** Dashboard deal metrics. */
export interface DealMetrics {
  totalDeals: number;
  openPipeline: number;
  wonThisMonth: number;
  openValue: number;
}

/** Paginated deal list response. */
export interface DealListResponse {
  items: DealSummary[];
  total: number;
  page: number;
  limit: number;
}
