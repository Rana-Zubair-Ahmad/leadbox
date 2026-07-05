import type { OrganizationSettings, OrganizationSummary } from "@leadbox/shared";
import { apiFetch } from "./client";

export function getOrganization(accessToken: string): Promise<OrganizationSummary> {
  return apiFetch<OrganizationSummary>("/organizations/me", accessToken);
}

export function updateOrganization(
  accessToken: string,
  data: Partial<OrganizationSummary>,
): Promise<OrganizationSummary> {
  return apiFetch<OrganizationSummary>("/organizations/me", accessToken, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export function getOrganizationSettings(accessToken: string): Promise<OrganizationSettings> {
  return apiFetch<OrganizationSettings>("/organizations/me/settings", accessToken);
}

export function updateOrganizationSettings(
  accessToken: string,
  data: Partial<OrganizationSettings>,
): Promise<OrganizationSettings> {
  return apiFetch<OrganizationSettings>("/organizations/me/settings", accessToken, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}
