/** One turn of the in-app AI assistant chat, as the browser keeps it (text only). */
export interface AssistantChatMessage {
  role: "user" | "assistant";
  content: string;
}

/** Body of POST /assistant/chat. The last message must be from the user. */
export interface AssistantChatPayload {
  messages: AssistantChatMessage[];
  /** IANA time zone of the user's browser (e.g. Asia/Karachi), used for "tomorrow at 11". */
  timeZone?: string;
}

export type AssistantToolName = "search_leads" | "update_lead_status" | "create_follow_up_task";

/** Something the assistant did (or tried to do) while answering. */
export interface AssistantAction {
  tool: AssistantToolName;
  ok: boolean;
  /** Short human-readable line, e.g. "Bilal Ahmed: new → contacted". */
  summary: string;
  leadId?: string;
  taskId?: string;
}

export interface AssistantChatResponse {
  reply: string;
  actions: AssistantAction[];
  /** True when the assistant changed data (status or tasks), so the UI should refresh. */
  changedData: boolean;
  model: string;
  usage: { inputTokens: number; outputTokens: number; steps: number };
}

/** GET /assistant/status — whether the assistant can run (it needs Claude credentials). */
export interface AssistantStatus {
  enabled: boolean;
  model?: string;
}
