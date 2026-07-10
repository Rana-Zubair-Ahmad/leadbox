import type { DealBoard, DealListResponse, DealMetrics, DealSummary } from "@leadbox/shared";
import { apiFetch } from "./client";
import { listPipelines } from "./leads";

export function getDealMetrics(accessToken: string): Promise<DealMetrics> {
  return apiFetch<DealMetrics>("/deals/metrics", accessToken);
}

export function listDeals(
  accessToken: string,
  params?: Record<string, string | number>,
): Promise<DealListResponse> {
  const query = params
    ? `?${new URLSearchParams(params as Record<string, string>).toString()}`
    : "";
  return apiFetch<DealListResponse>(`/deals${query}`, accessToken);
}

export function getDeal(accessToken: string, id: string): Promise<DealSummary> {
  return apiFetch<DealSummary>(`/deals/${id}`, accessToken);
}

export function createDeal(
  accessToken: string,
  data: {
    customerId: string;
    pipelineId: string;
    stageId: string;
    title: string;
    value: number;
    leadId?: string;
    assignedTo?: string;
  },
): Promise<DealSummary> {
  return apiFetch<DealSummary>("/deals", accessToken, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function moveDealStage(
  accessToken: string,
  id: string,
  stageId: string,
): Promise<DealSummary> {
  return apiFetch<DealSummary>(`/deals/${id}/stage`, accessToken, {
    method: "PATCH",
    body: JSON.stringify({ stageId }),
  });
}

export function markDealWon(accessToken: string, id: string): Promise<DealSummary> {
  return apiFetch<DealSummary>(`/deals/${id}/win`, accessToken, { method: "PATCH" });
}

export function markDealLost(
  accessToken: string,
  id: string,
  lostReason?: string,
): Promise<DealSummary> {
  return apiFetch<DealSummary>(`/deals/${id}/lose`, accessToken, {
    method: "PATCH",
    body: JSON.stringify({ lostReason }),
  });
}

export async function getDealBoard(accessToken: string, pipelineId: string): Promise<DealBoard> {
  return apiFetch<DealBoard>(`/pipelines/${pipelineId}/deals-board`, accessToken);
}

export async function loadDefaultDealBoard(accessToken: string): Promise<DealBoard | null> {
  const pipelines = await listPipelines(accessToken);
  const pipeline = pipelines.find((p) => p.isDefault) ?? pipelines[0];
  if (!pipeline) return null;
  return getDealBoard(accessToken, pipeline.id);
}
