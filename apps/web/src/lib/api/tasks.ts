import type {
  NotificationSummary,
  ReminderListResponse,
  ReminderSummary,
  TaskListResponse,
  TaskMetrics,
  TaskSummary,
} from "@leadbox/shared";
import { apiFetch } from "./client";

export function getTaskMetrics(accessToken: string): Promise<TaskMetrics> {
  return apiFetch<TaskMetrics>("/tasks/metrics", accessToken);
}

export function listTasks(
  accessToken: string,
  params?: Record<string, string | number>,
): Promise<TaskListResponse> {
  const query = params
    ? `?${new URLSearchParams(params as Record<string, string>).toString()}`
    : "";
  return apiFetch<TaskListResponse>(`/tasks${query}`, accessToken);
}

export function createTask(
  accessToken: string,
  data: {
    title: string;
    assignedTo: string;
    description?: string;
    leadId?: string;
    customerId?: string;
    dealId?: string;
    priority?: string;
    dueAt?: string;
  },
): Promise<TaskSummary> {
  return apiFetch<TaskSummary>("/tasks", accessToken, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function completeTask(accessToken: string, id: string): Promise<TaskSummary> {
  return apiFetch<TaskSummary>(`/tasks/${id}/complete`, accessToken, { method: "PATCH" });
}

export function deleteTask(accessToken: string, id: string): Promise<void> {
  return apiFetch<void>(`/tasks/${id}`, accessToken, { method: "DELETE" });
}

export function listReminders(accessToken: string): Promise<ReminderListResponse> {
  return apiFetch<ReminderListResponse>("/reminders", accessToken);
}

export function listUpcomingReminders(accessToken: string): Promise<ReminderSummary[]> {
  return apiFetch<ReminderSummary[]>("/reminders/upcoming", accessToken);
}

export function createReminder(
  accessToken: string,
  data: {
    title: string;
    remindAt: string;
    message?: string;
    leadId?: string;
    customerId?: string;
    dealId?: string;
    taskId?: string;
  },
): Promise<ReminderSummary> {
  return apiFetch<ReminderSummary>("/reminders", accessToken, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function cancelReminder(accessToken: string, id: string): Promise<ReminderSummary> {
  return apiFetch<ReminderSummary>(`/reminders/${id}/cancel`, accessToken, { method: "PATCH" });
}

export function listNotifications(accessToken: string): Promise<NotificationSummary[]> {
  return apiFetch<NotificationSummary[]>("/notifications", accessToken);
}

export function getUnreadNotificationCount(accessToken: string): Promise<{ count: number }> {
  return apiFetch<{ count: number }>("/notifications/unread-count", accessToken);
}

export function markNotificationRead(
  accessToken: string,
  id: string,
): Promise<NotificationSummary> {
  return apiFetch<NotificationSummary>(`/notifications/${id}/read`, accessToken, {
    method: "PATCH",
  });
}

export function markAllNotificationsRead(accessToken: string): Promise<{ success: boolean }> {
  return apiFetch<{ success: boolean }>("/notifications/read-all", accessToken, {
    method: "PATCH",
  });
}
