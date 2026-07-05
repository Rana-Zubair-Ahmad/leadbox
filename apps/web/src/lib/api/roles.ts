import type { PermissionSummary, RoleSummary } from "@leadbox/shared";
import { apiFetch } from "./client";

export function listRoles(accessToken: string): Promise<RoleSummary[]> {
  return apiFetch<RoleSummary[]>("/roles", accessToken);
}

export function listPermissions(accessToken: string): Promise<PermissionSummary[]> {
  return apiFetch<PermissionSummary[]>("/permissions", accessToken);
}
