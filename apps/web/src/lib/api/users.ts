import type { UserSummary } from "@leadbox/shared";
import { apiFetch } from "./client";

export function listUsers(accessToken: string): Promise<UserSummary[]> {
  return apiFetch<UserSummary[]>("/users", accessToken);
}

export function inviteUser(
  accessToken: string,
  data: { email: string; firstName: string; lastName: string; roleId: string },
): Promise<{ user: UserSummary; message: string }> {
  return apiFetch<{ user: UserSummary; message: string }>("/users/invite", accessToken, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function deactivateUser(accessToken: string, userId: string): Promise<void> {
  return apiFetch<void>(`/users/${userId}`, accessToken, { method: "DELETE" });
}

export function acceptInvite(token: string, password: string): Promise<{ message: string }> {
  return apiFetch<{ message: string }>("/auth/accept-invite", null, {
    method: "POST",
    body: JSON.stringify({ token, password }),
  });
}
