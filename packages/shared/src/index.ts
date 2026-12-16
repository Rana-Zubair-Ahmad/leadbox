export * from "./enums";
export * from "./types/entities";
export * from "./types/auth";
export * from "./types/rbac";
export * from "./types/org-management";
export * from "./types/lead-management";
export * from "./types/whatsapp";
export * from "./types/customer-management";
export * from "./types/deal-management";
export * from "./types/task-management";
export * from "./types/assistant";
export * from "./types/analytics";
export * from "./types/billing-management";
export * from "./types/template-management";
export * from "./types/audit-management";
export * from "./permissions";
export * from "./roles";
export * from "./whatsapp-chat";

/** Service health status used by the API health endpoint and frontend status display. */
export type ServiceStatus = "up" | "down";

/** Response shape for GET /api/v1/health — shared between API and web app. */
export interface HealthResponse {
  status: "ok" | "degraded" | "error";
  db: ServiceStatus;
  redis: ServiceStatus;
  timestamp: string;
  version: string;
}

/** Application-wide constants shared across frontend and backend. */
export const APP_NAME = "LeadBox";
export const APP_TAGLINE = "WhatsApp-first CRM for growing businesses";
export const API_VERSION = "v1";

/** Default pipeline stages seeded for new organizations. */
export const DEFAULT_PIPELINE_STAGES = [
  { name: "New", order: 0, probability: 10, color: "#6366f1" },
  { name: "Contacted", order: 1, probability: 25, color: "#8b5cf6" },
  { name: "Qualified", order: 2, probability: 50, color: "#a855f7" },
  { name: "Proposal", order: 3, probability: 75, color: "#d946ef" },
  { name: "Won", order: 4, probability: 100, color: "#22c55e" },
  { name: "Lost", order: 5, probability: 0, color: "#ef4444" },
] as const;

/** MongoDB collection names — single source of truth for API and docs. */
export const COLLECTIONS = {
  ORGANIZATIONS: "organizations",
  USERS: "users",
  ROLES: "roles",
  PERMISSIONS: "permissions",
  TEAMS: "teams",
  TEAM_MEMBERS: "team_members",
  PIPELINES: "pipelines",
  STAGES: "stages",
  LEADS: "leads",
  CUSTOMERS: "customers",
  CONTACTS: "contacts",
  DEALS: "deals",
  NOTES: "notes",
  ACTIVITIES: "activities",
  TASKS: "tasks",
  REMINDERS: "reminders",
  WHATSAPP_MESSAGES: "whatsapp_messages",
  TEMPLATES: "templates",
  NOTIFICATIONS: "notifications",
  AUDIT_LOGS: "audit_logs",
  INTEGRATIONS: "integrations",
  SUBSCRIPTIONS: "subscriptions",
  BILLING: "billing",
  SETTINGS: "settings",
  LEAD_EXTRACTIONS: "lead_extractions",
} as const;
