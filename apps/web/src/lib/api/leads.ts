import type {
  ActivitySummary,
  ExtractLeadPayload,
  LeadExtractionResult,
  LeadIntent,
  UpdateLeadIntentPayload,
  LeadListResponse,
  LeadMetrics,
  LeadSummary,
  NoteSummary,
  PipelineBoard,
  PipelineSummary,
} from "@leadbox/shared";
import { apiFetch } from "./client";

export function getLeadMetrics(accessToken: string): Promise<LeadMetrics> {
  return apiFetch<LeadMetrics>("/leads/metrics", accessToken);
}

export function listLeads(
  accessToken: string,
  params?: Record<string, string | number>,
): Promise<LeadListResponse> {
  const query = params
    ? `?${new URLSearchParams(params as Record<string, string>).toString()}`
    : "";
  return apiFetch<LeadListResponse>(`/leads${query}`, accessToken);
}

export function getLead(accessToken: string, id: string): Promise<LeadSummary> {
  return apiFetch<LeadSummary>(`/leads/${id}`, accessToken);
}

export function createLead(
  accessToken: string,
  data: Partial<LeadSummary> & { firstName: string },
): Promise<LeadSummary> {
  return apiFetch<LeadSummary>("/leads", accessToken, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function updateLead(
  accessToken: string,
  id: string,
  data: Partial<LeadSummary>,
): Promise<LeadSummary> {
  return apiFetch<LeadSummary>(`/leads/${id}`, accessToken, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export function deleteLead(accessToken: string, id: string): Promise<void> {
  return apiFetch<void>(`/leads/${id}`, accessToken, { method: "DELETE" });
}

export function assignLead(
  accessToken: string,
  id: string,
  data: { assignedTo?: string; teamId?: string },
): Promise<LeadSummary> {
  return apiFetch<LeadSummary>(`/leads/${id}/assign`, accessToken, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export function moveLeadStage(
  accessToken: string,
  id: string,
  stageId: string,
): Promise<LeadSummary> {
  return apiFetch<LeadSummary>(`/leads/${id}/stage`, accessToken, {
    method: "PATCH",
    body: JSON.stringify({ stageId }),
  });
}

export function listLeadActivities(
  accessToken: string,
  leadId: string,
): Promise<ActivitySummary[]> {
  return apiFetch<ActivitySummary[]>(`/leads/${leadId}/activities`, accessToken);
}

export function listLeadNotes(accessToken: string, leadId: string): Promise<NoteSummary[]> {
  return apiFetch<NoteSummary[]>(`/leads/${leadId}/notes`, accessToken);
}

export function createLeadNote(
  accessToken: string,
  leadId: string,
  content: string,
): Promise<NoteSummary> {
  return apiFetch<NoteSummary>(`/leads/${leadId}/notes`, accessToken, {
    method: "POST",
    body: JSON.stringify({ content }),
  });
}

export function listPipelines(accessToken: string): Promise<PipelineSummary[]> {
  return apiFetch<PipelineSummary[]>("/pipelines", accessToken);
}

export function getPipelineBoard(accessToken: string, pipelineId: string): Promise<PipelineBoard> {
  return apiFetch<PipelineBoard>(`/pipelines/${pipelineId}/board`, accessToken);
}

/** Re-score a lead's interest from its WhatsApp conversation now. */
export function scoreLead(accessToken: string, id: string): Promise<LeadIntent> {
  return apiFetch<LeadIntent>(`/leads/${id}/score`, accessToken, { method: "POST" });
}

/** Agent correction of the AI's interest label. */
export function updateLeadIntent(
  accessToken: string,
  id: string,
  data: UpdateLeadIntentPayload,
): Promise<LeadIntent> {
  return apiFetch<LeadIntent>(`/leads/${id}/intent`, accessToken, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

/** Paste a WhatsApp chat → name, budget, requirement and intent, saved as a lead (unless save is false). */
export function extractLeadFromChat(
  accessToken: string,
  data: ExtractLeadPayload,
): Promise<LeadExtractionResult> {
  return apiFetch<LeadExtractionResult>("/leads/extract", accessToken, {
    method: "POST",
    body: JSON.stringify(data),
  });
}
