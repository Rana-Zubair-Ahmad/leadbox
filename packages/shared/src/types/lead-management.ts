import type { LeadSource, LeadStatus, Priority } from "../enums";

/** Lead summary for list and board views. */
export interface LeadSummary {
  id: string;
  firstName: string;
  lastName?: string;
  email?: string;
  phone?: string;
  company?: string;
  source: LeadSource;
  status: LeadStatus;
  priority: Priority;
  pipelineId?: string;
  stageId?: string;
  assignedTo?: string;
  assignedToName?: string;
  teamId?: string;
  score: number;
  value?: number;
  currency: string;
  tags: Array<{ name: string; color?: string }>;
  lastContactedAt?: string;
  nextFollowUpAt?: string;
  convertedCustomerId?: string;
  convertedAt?: string;
  createdAt: string;
}

/** Pipeline with ordered stages. */
export interface PipelineSummary {
  id: string;
  name: string;
  description?: string;
  isDefault: boolean;
  order: number;
}

/** Stage within a pipeline. */
export interface StageSummary {
  id: string;
  pipelineId: string;
  name: string;
  order: number;
  probability: number;
  color?: string;
}

/** Kanban board data — stages with their leads. */
export interface PipelineBoard {
  pipeline: PipelineSummary;
  stages: Array<StageSummary & { leads: LeadSummary[] }>;
}

/** Immutable activity on a lead timeline. */
export interface ActivitySummary {
  id: string;
  type: string;
  actorId?: string;
  actorName?: string;
  leadId?: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

/** Note attached to a lead. */
export interface NoteSummary {
  id: string;
  leadId?: string;
  authorId: string;
  authorName?: string;
  content: string;
  isPinned: boolean;
  createdAt: string;
}

/** Dashboard lead metrics. */
export interface LeadMetrics {
  totalLeads: number;
  openPipeline: number;
  wonThisMonth: number;
  overdueFollowUps: number;
}

/** Paginated lead list response. */
export interface LeadListResponse {
  items: LeadSummary[];
  total: number;
  page: number;
  limit: number;
}
