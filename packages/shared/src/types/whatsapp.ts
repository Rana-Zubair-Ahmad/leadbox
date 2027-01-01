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
  /** Meta message type (text, image, audio…). */
  type?: string;
  /** Written and sent by the automatic reply agent. */
  automatic?: boolean;
  /** Why sending failed, from Meta. */
  errorCode?: number;
  errorMessage?: string;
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
  /** Free-form messages are allowed until this time; after it (or when missing) only templates are. */
  windowExpiresAt?: string;
  /** What the AI read from the chat: requirement, location, timeline, budget. */
  details?: Array<{ label: string; value: string }>;
}

/** Send an outbound WhatsApp message: free-form `body` inside the 24-hour window, or an approved template. */
export interface SendWhatsAppMessagePayload {
  leadId: string;
  body?: string;
  templateId?: string;
  variables?: Record<string, string>;
}
