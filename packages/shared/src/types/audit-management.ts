import type { AuditAction } from "../enums";

/** Audit log entry for the activity trail UI. */
export interface AuditLogSummary {
  id: string;
  userId?: string;
  userName?: string;
  action: AuditAction;
  resource: string;
  resourceId?: string;
  changes?: Record<string, unknown>;
  ipAddress?: string;
  createdAt: string;
}

/** Paginated audit log list. */
export interface AuditLogListResponse {
  items: AuditLogSummary[];
  total: number;
  page: number;
  limit: number;
}
