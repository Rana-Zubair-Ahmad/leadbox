import type { AuditLogListResponse } from "@leadbox/shared";
import { apiFetch } from "./client";

export function listAuditLogs(
  accessToken: string,
  page = 1,
): Promise<AuditLogListResponse> {
  return apiFetch<AuditLogListResponse>(`/audit-logs?page=${page}&limit=30`, accessToken);
}
