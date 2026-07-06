import type {
  ConnectWhatsAppPayload,
  SendWhatsAppMessagePayload,
  WhatsAppConversationSummary,
  WhatsAppIntegrationSummary,
  WhatsAppMessageSummary,
} from "@leadbox/shared";
import { apiFetch } from "./client";

export function getWhatsAppStatus(accessToken: string): Promise<WhatsAppIntegrationSummary> {
  return apiFetch<WhatsAppIntegrationSummary>("/integrations/whatsapp", accessToken);
}

export function connectWhatsApp(
  accessToken: string,
  data: ConnectWhatsAppPayload,
): Promise<WhatsAppIntegrationSummary> {
  return apiFetch<WhatsAppIntegrationSummary>("/integrations/whatsapp", accessToken, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function disconnectWhatsApp(accessToken: string): Promise<WhatsAppIntegrationSummary> {
  return apiFetch<WhatsAppIntegrationSummary>("/integrations/whatsapp", accessToken, {
    method: "DELETE",
  });
}

export function listConversations(accessToken: string): Promise<WhatsAppConversationSummary[]> {
  return apiFetch<WhatsAppConversationSummary[]>("/whatsapp/conversations", accessToken);
}

export function listMessages(
  accessToken: string,
  leadId: string,
): Promise<WhatsAppMessageSummary[]> {
  return apiFetch<WhatsAppMessageSummary[]>(
    `/whatsapp/conversations/${leadId}/messages`,
    accessToken,
  );
}

export function sendWhatsAppMessage(
  accessToken: string,
  data: SendWhatsAppMessagePayload,
): Promise<WhatsAppMessageSummary> {
  return apiFetch<WhatsAppMessageSummary>("/whatsapp/messages", accessToken, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function simulateInboundMessage(
  accessToken: string,
  data: { from: string; body: string; contactName?: string },
): Promise<WhatsAppMessageSummary> {
  return apiFetch<WhatsAppMessageSummary>("/whatsapp/dev/simulate-inbound", accessToken, {
    method: "POST",
    body: JSON.stringify(data),
  });
}
