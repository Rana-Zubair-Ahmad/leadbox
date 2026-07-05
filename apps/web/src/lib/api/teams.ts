import type { TeamMemberSummary, TeamSummary } from "@leadbox/shared";
import { apiFetch } from "./client";

export function listTeams(accessToken: string): Promise<TeamSummary[]> {
  return apiFetch<TeamSummary[]>("/teams", accessToken);
}

export function createTeam(
  accessToken: string,
  data: { name: string; description?: string },
): Promise<TeamSummary> {
  return apiFetch<TeamSummary>("/teams", accessToken, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function listTeamMembers(accessToken: string, teamId: string): Promise<TeamMemberSummary[]> {
  return apiFetch<TeamMemberSummary[]>(`/teams/${teamId}/members`, accessToken);
}

export function addTeamMember(
  accessToken: string,
  teamId: string,
  userId: string,
): Promise<TeamMemberSummary> {
  return apiFetch<TeamMemberSummary>(`/teams/${teamId}/members`, accessToken, {
    method: "POST",
    body: JSON.stringify({ userId }),
  });
}

export function deleteTeam(accessToken: string, teamId: string): Promise<void> {
  return apiFetch<void>(`/teams/${teamId}`, accessToken, { method: "DELETE" });
}
