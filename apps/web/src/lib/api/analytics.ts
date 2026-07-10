import type {
  AnalyticsOverview,
  AnalyticsTrends,
  ConversionMetrics,
  LostReasonItem,
  PipelineFunnel,
  SourceBreakdownItem,
} from "@leadbox/shared";
import { apiFetch } from "./client";

export function getAnalyticsOverview(accessToken: string): Promise<AnalyticsOverview> {
  return apiFetch<AnalyticsOverview>("/analytics/overview", accessToken);
}

export function getAnalyticsFunnel(
  accessToken: string,
  params?: { pipelineId?: string; entity?: "leads" | "deals" },
): Promise<PipelineFunnel> {
  const query = params
    ? `?${new URLSearchParams(
        Object.fromEntries(
          Object.entries(params).filter(([, v]) => v != null) as [string, string][],
        ),
      ).toString()}`
    : "";
  return apiFetch<PipelineFunnel>(`/analytics/funnel${query}`, accessToken);
}

export function getConversionMetrics(accessToken: string): Promise<ConversionMetrics> {
  return apiFetch<ConversionMetrics>("/analytics/conversion", accessToken);
}

export function getSourceBreakdown(accessToken: string): Promise<SourceBreakdownItem[]> {
  return apiFetch<SourceBreakdownItem[]>("/analytics/by-source", accessToken);
}

export function getLostReasons(accessToken: string): Promise<LostReasonItem[]> {
  return apiFetch<LostReasonItem[]>("/analytics/lost-reasons", accessToken);
}

export function getAnalyticsTrends(
  accessToken: string,
  days = 30,
): Promise<AnalyticsTrends> {
  return apiFetch<AnalyticsTrends>(`/analytics/trends?days=${days}`, accessToken);
}
