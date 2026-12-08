import type { IntentLabel, IntentSource, LeadSource, LeadStatus, Priority } from "../enums";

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
  /** Latest interest judgement from the conversation, if the lead has been scored. */
  intent?: LeadIntent;
}

/** Interest judgement for a lead, produced by AI scoring or set by an agent. */
export interface LeadIntent {
  label: IntentLabel;
  /** 0–100; always inside the band for the label (hot 75–100, warm 45–74, cold 15–44, not interested 0–14). */
  score: number;
  /** One-sentence explanation grounded in what the customer said. */
  reason: string;
  /** Suggested next step for the agent. */
  nextAction?: string;
  /** Detected conversation language (english, urdu, roman_urdu, mixed, other). */
  language?: string;
  source: IntentSource;
  /** Model or classifier that produced the label (e.g. claude-opus-5-5, rules-v1). */
  model?: string;
  promptVersion?: string;
  /** Number of messages the judgement was based on. */
  messageCount?: number;
  /** When an agent overrides the AI, the label the AI had given. */
  correctedFrom?: IntentLabel;
  scoredAt: string;
}

/** PATCH /leads/:id/intent — an agent corrects the label. */
export interface UpdateLeadIntentPayload {
  label: IntentLabel;
  reason?: string;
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
