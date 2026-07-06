import type { MessageDirection, MessageStatus } from "../enums";

/** WhatsApp Business API connection status (no secrets). */
export interface WhatsAppIntegrationSummary {
  connected: boolean;
  isActive: boolean;
  phoneNumber?: string;
  displayName?: string;
  phoneNumberId?: string;
  lastSyncAt?: string;
}

/** Payload to connect WhatsApp Business API. */
export interface ConnectWhatsAppPayload {
  accessToken: string;
  phoneNumberId: string;
  phoneNumber: string;
  businessAccountId?: string;
  displayName?: string;
}

/** WhatsApp message for chat UI. */
export interface WhatsAppMessageSummary {
  id: string;
  leadId?: string;
  direction: MessageDirection;
  status: MessageStatus;
  from: string;
  to: string;
  body: string;
  mediaUrl?: string;
  sentAt?: string;
  deliveredAt?: string;
  readAt?: string;
  createdAt: string;
}

/** Conversation thread grouped by lead. */
export interface WhatsAppConversationSummary {
  leadId: string;
  leadName: string;
  phone: string;
  lastMessage?: string;
  lastMessageAt?: string;
  lastDirection?: MessageDirection;
  unreadCount: number;
}

/** Send an outbound WhatsApp message. */
export interface SendWhatsAppMessagePayload {
  leadId: string;
  body: string;
}
