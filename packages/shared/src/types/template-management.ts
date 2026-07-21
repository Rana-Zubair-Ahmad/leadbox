import type { TemplateType } from "../enums";

/** Message template summary. */
export interface TemplateSummary {
  id: string;
  name: string;
  type: TemplateType;
  subject?: string;
  body: string;
  variables: string[];
  isApproved: boolean;
  language: string;
  createdAt: string;
}

/** Paginated template list. */
export interface TemplateListResponse {
  items: TemplateSummary[];
  total: number;
  page: number;
  limit: number;
}
