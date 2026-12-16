import type Anthropic from "@anthropic-ai/sdk";
import { Types } from "mongoose";
import { AssistantToolName, IntentLabel, LeadStatus, PermissionKey, Priority } from "@leadbox/shared";

/**
 * The three tools the assistant can call. Schemas are strict, so Claude's inputs always match
 * them; the parsers below still re-check every field, because the server owns validation.
 */
export const ASSISTANT_TOOLS: Anthropic.Beta.BetaTool[] = [
  {
    name: "search_leads",
    description:
      "Find leads in the user's workspace. Call this whenever the user mentions a lead by name, phone, " +
      "email or company, asks for a list (e.g. hot leads, my leads, new leads), or before changing a lead " +
      "or creating a task for one, to get its id. Returns up to `limit` leads, hottest first.",
    strict: true,
    input_schema: {
      type: "object",
      additionalProperties: false,
      properties: {
        query: {
          type: "string",
          description: "Words from the lead's name, phone, email or company. Leave out to list by filters only.",
        },
        status: { type: "string", enum: Object.values(LeadStatus), description: "Only leads with this status." },
        intent: {
          type: "string",
          enum: Object.values(IntentLabel),
          description: "Only leads with this AI intent label (hot, warm, cold, not_interested).",
        },
        assignedToMe: { type: "boolean", description: "Only leads assigned to the signed-in user." },
        limit: { type: "integer", description: "How many leads to return, 1-20. Default 10." },
      },
      required: [],
    },
  },
  {
    name: "update_lead_status",
    description:
      "Change one lead's status (and move its card to the pipeline stage of the same name, if there is one). " +
      "Call this only when the user asks for the change, and only with an id from search_leads.",
    strict: true,
    input_schema: {
      type: "object",
      additionalProperties: false,
      properties: {
        leadId: { type: "string", description: "The lead's id from search_leads." },
        status: { type: "string", enum: Object.values(LeadStatus), description: "The new status." },
        reason: { type: "string", description: "Optional short note on why, in the user's words." },
      },
      required: ["leadId", "status"],
    },
  },
  {
    name: "create_follow_up_task",
    description:
      "Create a follow-up task (a reminder to call, message or visit) on a lead, assigned to the signed-in user. " +
      "Call this when the user asks to be reminded or to schedule a follow-up, with an id from search_leads.",
    strict: true,
    input_schema: {
      type: "object",
      additionalProperties: false,
      properties: {
        leadId: { type: "string", description: "The lead's id from search_leads." },
        title: { type: "string", description: "Starts with a verb, e.g. 'Call Bilal Ahmed about the DHA plot'." },
        dueAt: {
          type: "string",
          description: "Exact due time in ISO 8601 with the user's UTC offset, e.g. 2026-12-17T11:00:00+05:00.",
        },
        priority: { type: "string", enum: Object.values(Priority), description: "Default medium." },
        notes: { type: "string", description: "Optional details for the task." },
      },
      required: ["leadId", "title", "dueAt"],
    },
  },
];

/** Which permission each tool needs, on top of leads:read for the endpoint itself. */
export const TOOL_PERMISSIONS: Record<AssistantToolName, PermissionKey> = {
  search_leads: "leads:read",
  update_lead_status: "leads:write",
  create_follow_up_task: "tasks:write",
};

export const WRITE_TOOLS: ReadonlySet<AssistantToolName> = new Set(["update_lead_status", "create_follow_up_task"]);

export function isAssistantTool(name: string): name is AssistantToolName {
  return name in TOOL_PERMISSIONS;
}

/** A tool input that failed validation; its message goes back to Claude as an error result. */
export class ToolInputError extends Error {}

export interface SearchLeadsInput {
  query?: string;
  status?: LeadStatus;
  intent?: IntentLabel;
  assignedToMe: boolean;
  limit: number;
}

export interface UpdateLeadStatusInput {
  leadId: string;
  status: LeadStatus;
  reason?: string;
}

export interface CreateFollowUpInput {
  leadId: string;
  title: string;
  dueAt: Date;
  priority?: Priority;
  notes?: string;
}

/** ISO 8601 date-time that names its offset (Z or ±hh:mm), so "11:00" is never read in server time. */
const ISO_WITH_OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/;

export function parseSearchInput(input: unknown): SearchLeadsInput {
  const raw = asObject(input);
  const query = optionalString(raw.query, "query", 100);
  const limit = raw.limit === undefined ? 10 : Number(raw.limit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 20) throw new ToolInputError("limit must be an integer from 1 to 20");
  return {
    query: query || undefined,
    status: optionalEnum(raw.status, Object.values(LeadStatus), "status"),
    intent: optionalEnum(raw.intent, Object.values(IntentLabel), "intent"),
    assignedToMe: raw.assignedToMe === true,
    limit,
  };
}

export function parseUpdateStatusInput(input: unknown): UpdateLeadStatusInput {
  const raw = asObject(input);
  const status = optionalEnum(raw.status, Object.values(LeadStatus), "status");
  if (!status) throw new ToolInputError("status is required");
  return {
    leadId: requireLeadId(raw.leadId),
    status,
    reason: optionalString(raw.reason, "reason", 300) || undefined,
  };
}

export function parseFollowUpInput(input: unknown, now: Date = new Date()): CreateFollowUpInput {
  const raw = asObject(input);
  const title = optionalString(raw.title, "title", 200);
  if (!title) throw new ToolInputError("title is required");

  const dueText = optionalString(raw.dueAt, "dueAt", 40);
  if (!dueText || !ISO_WITH_OFFSET.test(dueText)) {
    throw new ToolInputError("dueAt must be an ISO 8601 date-time with a UTC offset, e.g. 2026-12-17T11:00:00+05:00");
  }
  const dueAt = new Date(dueText);
  if (Number.isNaN(dueAt.getTime())) throw new ToolInputError("dueAt is not a real date");
  if (dueAt.getTime() < now.getTime() - 60 * 60 * 1000) throw new ToolInputError("dueAt is in the past");
  if (dueAt.getTime() > now.getTime() + 366 * 24 * 60 * 60 * 1000) throw new ToolInputError("dueAt is more than a year away");

  return {
    leadId: requireLeadId(raw.leadId),
    title,
    dueAt,
    priority: optionalEnum(raw.priority, Object.values(Priority), "priority"),
    notes: optionalString(raw.notes, "notes", 1000) || undefined,
  };
}

function asObject(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new ToolInputError("input must be an object");
  return input as Record<string, unknown>;
}

function optionalString(value: unknown, field: string, max: number): string {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") throw new ToolInputError(`${field} must be a string`);
  const trimmed = value.trim();
  if (trimmed.length > max) throw new ToolInputError(`${field} is longer than ${max} characters`);
  return trimmed;
}

function optionalEnum<T extends string>(value: unknown, allowed: T[], field: string): T | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "string" || !allowed.includes(value as T)) {
    throw new ToolInputError(`${field} must be one of: ${allowed.join(", ")}`);
  }
  return value as T;
}

function requireLeadId(value: unknown): string {
  if (typeof value !== "string" || !Types.ObjectId.isValid(value) || value.length !== 24) {
    throw new ToolInputError("leadId must be a lead id returned by search_leads");
  }
  return value;
}
