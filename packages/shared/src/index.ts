export * from "./enums";
export * from "./types/entities";
export * from "./types/auth";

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

/** Default permission keys seeded on first organization setup (M4). */
export const SYSTEM_PERMISSIONS = [
  "leads:read",
  "leads:write",
  "leads:delete",
  "leads:assign",
  "customers:read",
  "customers:write",
  "deals:read",
  "deals:write",
  "teams:read",
  "teams:write",
  "settings:read",
  "settings:write",
  "billing:read",
  "billing:write",
  "integrations:read",
  "integrations:write",
  "reports:read",
  "users:read",
  "users:write",
  "roles:read",
  "roles:write",
] as const;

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
} as const;
