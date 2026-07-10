import type { Priority, ReminderStatus, TaskStatus } from "../enums";

/** Task summary for list views. */
export interface TaskSummary {
  id: string;
  title: string;
  description?: string;
  leadId?: string;
  customerId?: string;
  dealId?: string;
  assignedTo: string;
  assignedToName?: string;
  createdBy: string;
  createdByName?: string;
  status: TaskStatus;
  priority: Priority;
  dueAt?: string;
  completedAt?: string;
  createdAt: string;
}

/** Paginated task list response. */
export interface TaskListResponse {
  items: TaskSummary[];
  total: number;
  page: number;
  limit: number;
}

/** Dashboard task metrics. */
export interface TaskMetrics {
  openTasks: number;
  overdueTasks: number;
  dueToday: number;
  completedThisWeek: number;
}

/** Scheduled reminder summary. */
export interface ReminderSummary {
  id: string;
  userId: string;
  leadId?: string;
  customerId?: string;
  dealId?: string;
  taskId?: string;
  title: string;
  message?: string;
  remindAt: string;
  status: ReminderStatus;
  sentAt?: string;
  createdAt: string;
}

/** Paginated reminder list response. */
export interface ReminderListResponse {
  items: ReminderSummary[];
  total: number;
  page: number;
  limit: number;
}

/** In-app notification summary. */
export interface NotificationSummary {
  id: string;
  type: string;
  title: string;
  body: string;
  link?: string;
  isRead: boolean;
  readAt?: string;
  createdAt: string;
}
