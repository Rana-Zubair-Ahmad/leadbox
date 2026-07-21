import type { TemplateListResponse, TemplateSummary, TemplateType } from "@leadbox/shared";
import { apiFetch } from "./client";

export function listTemplates(
  accessToken: string,
  params?: { type?: TemplateType },
): Promise<TemplateListResponse> {
  const query = params?.type ? `?type=${params.type}` : "";
  return apiFetch<TemplateListResponse>(`/templates${query}`, accessToken);
}

export function createTemplate(
  accessToken: string,
  data: {
    name: string;
    type: TemplateType;
    body: string;
    subject?: string;
    isApproved?: boolean;
  },
): Promise<TemplateSummary> {
  return apiFetch<TemplateSummary>("/templates", accessToken, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function deleteTemplate(accessToken: string, id: string): Promise<void> {
  return apiFetch<void>(`/templates/${id}`, accessToken, { method: "DELETE" });
}
