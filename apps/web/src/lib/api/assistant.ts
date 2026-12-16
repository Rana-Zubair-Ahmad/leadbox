import type { AssistantChatPayload, AssistantChatResponse, AssistantStatus } from "@leadbox/shared";
import { apiFetch } from "./client";

export function getAssistantStatus(token: string): Promise<AssistantStatus> {
  return apiFetch<AssistantStatus>("/assistant/status", token);
}

export function sendAssistantMessage(token: string, payload: AssistantChatPayload): Promise<AssistantChatResponse> {
  return apiFetch<AssistantChatResponse>("/assistant/chat", token, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
