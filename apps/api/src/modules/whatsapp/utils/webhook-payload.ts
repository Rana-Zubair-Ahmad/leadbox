import { MessageStatus } from "@leadbox/shared";

/** The parts of Meta's webhook payload LeadBox reads. Everything is optional: never trust the shape. */
interface MetaMessage {
  id?: string;
  from?: string;
  timestamp?: string;
  type?: string;
  text?: { body?: string };
  button?: { text?: string };
  interactive?: { button_reply?: { title?: string }; list_reply?: { title?: string } };
  reaction?: { emoji?: string };
  [type: string]: unknown;
}

interface MetaStatus {
  id?: string;
  status?: string;
  timestamp?: string;
  errors?: Array<{ code?: number; title?: string; message?: string; error_data?: { details?: string } }>;
}

interface MetaWebhookPayload {
  object?: string;
  entry?: Array<{
    changes?: Array<{
      value?: {
        metadata?: { phone_number_id?: string; display_phone_number?: string };
        contacts?: Array<{ wa_id?: string; profile?: { name?: string } }>;
        messages?: MetaMessage[];
        statuses?: MetaStatus[];
      };
    }>;
  }>;
}

export interface InboundMessageJob {
  phoneNumberId: string;
  businessPhone: string;
  externalId: string;
  from: string;
  contactName?: string;
  type: string;
  body: string;
  mediaMimeType?: string;
  /** ISO time the customer sent it. */
  sentAt?: string;
}

export interface MessageStatusJob {
  phoneNumberId: string;
  externalId: string;
  status: MessageStatus;
  at?: string;
  errorCode?: number;
  errorMessage?: string;
}

const STATUS_MAP: Record<string, MessageStatus> = {
  sent: MessageStatus.SENT,
  delivered: MessageStatus.DELIVERED,
  read: MessageStatus.READ,
  failed: MessageStatus.FAILED,
};

/** Flattens every entry, change, message and status in a webhook payload into separate jobs. */
export function parseWebhookPayload(payload: unknown): {
  messages: InboundMessageJob[];
  statuses: MessageStatusJob[];
  skipped: number;
} {
  const messages: InboundMessageJob[] = [];
  const statuses: MessageStatusJob[] = [];
  let skipped = 0;
  const body = (payload ?? {}) as MetaWebhookPayload;
  if (body.object !== "whatsapp_business_account") return { messages, statuses, skipped };

  for (const entry of list(body.entry)) {
    for (const change of list(entry?.changes)) {
      const value = change?.value;
      const phoneNumberId = value?.metadata?.phone_number_id;
      if (!value || !phoneNumberId) continue;

      for (const message of list(value.messages)) {
        if (!message?.id || !message.from) {
          skipped++;
          continue;
        }
        const type = message.type ?? "unknown";
        messages.push({
          phoneNumberId,
          businessPhone: value.metadata?.display_phone_number ?? "",
          externalId: message.id,
          from: message.from,
          contactName: list(value.contacts).find((c) => c?.wa_id === message.from)?.profile?.name,
          type,
          body: readBody(type, message),
          mediaMimeType: media(type, message)?.mime_type,
          sentAt: toIso(message.timestamp),
        });
      }

      for (const status of list(value.statuses)) {
        const mapped = status?.status ? STATUS_MAP[status.status] : undefined;
        if (!status?.id || !mapped) continue;
        const error = list(status.errors)[0];
        statuses.push({
          phoneNumberId,
          externalId: status.id,
          status: mapped,
          at: toIso(status.timestamp),
          errorCode: error?.code,
          errorMessage: error?.error_data?.details ?? error?.message ?? error?.title,
        });
      }
    }
  }
  return { messages, statuses, skipped };
}

function list<T>(value: T[] | undefined): T[] {
  return Array.isArray(value) ? value : [];
}

function media(type: string, message: MetaMessage): { caption?: string; filename?: string; mime_type?: string } | undefined {
  const part = message[type];
  return part && typeof part === "object" ? part : undefined;
}

/** What the customer wrote, or a readable placeholder such as "[image] caption" for other types. */
function readBody(type: string, message: MetaMessage): string {
  const text =
    message.text?.body ??
    message.button?.text ??
    message.interactive?.button_reply?.title ??
    message.interactive?.list_reply?.title;
  if (text?.trim()) return text;
  const part = media(type, message);
  const detail = part?.caption ?? part?.filename ?? message.reaction?.emoji;
  return detail ? `[${type}] ${detail}` : `[${type}]`;
}

function toIso(timestamp?: string): string | undefined {
  const seconds = Number(timestamp);
  return timestamp && Number.isFinite(seconds) ? new Date(seconds * 1000).toISOString() : undefined;
}
