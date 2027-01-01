import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { MessageStatus } from "@leadbox/shared";
import { randomUUID } from "node:crypto";
import { DEFAULT_WHATSAPP_API_VERSION } from "../../../config/env.validation";

interface SendTarget {
  accessToken: string;
  phoneNumberId: string;
  to: string;
}

export interface SendTextMessageParams extends SendTarget {
  body: string;
}

export interface SendTemplateMessageParams extends SendTarget {
  /** Template name and language exactly as approved in WhatsApp Manager. */
  name: string;
  language: string;
  /** Body variables in order. Numeric names ({{1}}) are sent by position, others by name. */
  parameters: Array<{ name: string; value: string }>;
}

export interface SendMessageResult {
  status: MessageStatus.SENT | MessageStatus.FAILED;
  externalId?: string;
  errorCode?: number;
  errorMessage?: string;
  /**
   * Failed sends only. "retryable": Meta certainly did not send it and a retry may work.
   * "rejected": Meta refused it. "unknown": no clear answer, so it may have been sent and
   * must not be repeated automatically.
   */
  failure?: "retryable" | "rejected" | "unknown";
}

const SEND_TIMEOUT_MS = 15_000;
/** Meta rate limits: app, business account, throughput, and business/customer pair. */
const RATE_LIMIT_CODES = new Set([4, 80007, 130429, 131056]);
/** The connection was never made, so nothing can have been sent. */
const NOT_CONNECTED = new Set(["ENOTFOUND", "ECONNREFUSED", "EAI_AGAIN", "UND_ERR_CONNECT_TIMEOUT"]);

/**
 * Meta WhatsApp Cloud API client.
 * Falls back to a dev stub when WHATSAPP_DEV_MODE=true or access token is "dev".
 */
@Injectable()
export class WhatsAppApiClient {
  private readonly logger = new Logger(WhatsAppApiClient.name);
  private readonly apiVersion: string;
  private readonly devMode: boolean;

  constructor(config: ConfigService) {
    this.apiVersion = config.get<string>("WHATSAPP_API_VERSION") || DEFAULT_WHATSAPP_API_VERSION;
    this.devMode = config.get<string>("WHATSAPP_DEV_MODE", "false") === "true";
    if (this.devMode && config.get<string>("WHATSAPP_ACCESS_TOKEN")) {
      this.logger.warn("WHATSAPP_DEV_MODE=true: messages are NOT sent to WhatsApp. Set it to false to go live.");
    }
  }

  isDevToken(accessToken: string): boolean {
    return this.devMode || accessToken === "dev" || accessToken.startsWith("dev:");
  }

  sendTextMessage(params: SendTextMessageParams): Promise<SendMessageResult> {
    return this.send(params, { type: "text", text: { body: params.body } });
  }

  sendTemplateMessage(params: SendTemplateMessageParams): Promise<SendMessageResult> {
    const parameters = params.parameters.map(({ name, value }) => ({
      type: "text",
      ...(/^\d+$/.test(name) ? {} : { parameter_name: name }),
      text: value,
    }));
    return this.send(params, {
      type: "template",
      template: {
        name: params.name,
        language: { code: params.language },
        ...(parameters.length ? { components: [{ type: "body", parameters }] } : {}),
      },
    });
  }

  private async send(target: SendTarget, content: Record<string, unknown>): Promise<SendMessageResult> {
    if (this.isDevToken(target.accessToken)) {
      this.logger.debug(`[dev] WhatsApp ${String(content.type)} message not sent (dev mode)`);
      return { externalId: `dev-${randomUUID()}`, status: MessageStatus.SENT };
    }

    const url = `https://graph.facebook.com/${this.apiVersion}/${target.phoneNumberId}/messages`;
    let response: Response;
    try {
      response = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${target.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: target.to.replace(/\D/g, ""),
          ...content,
        }),
        signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
      });
    } catch (err) {
      const code = (err as { cause?: { code?: string } }).cause?.code ?? (err as Error).name;
      this.logger.error(`WhatsApp send failed before an answer arrived: ${code}`);
      return {
        status: MessageStatus.FAILED,
        errorMessage: `No answer from WhatsApp (${code})`,
        failure: NOT_CONNECTED.has(code) ? "retryable" : "unknown",
      };
    }

    const data = (await response.json().catch(() => ({}))) as {
      messages?: Array<{ id: string }>;
      error?: { message?: string; code?: number; error_data?: { details?: string } };
    };

    const externalId = data.messages?.[0]?.id;
    if (response.ok && externalId) return { externalId, status: MessageStatus.SENT };

    const errorCode = data.error?.code;
    // Meta can quote the token back ("Malformed access token …"), so strip it before logging or saving.
    const errorMessage = [data.error?.message ?? `HTTP ${response.status}`, data.error?.error_data?.details]
      .filter(Boolean)
      .join(": ")
      .replaceAll(target.accessToken, "[redacted]");
    this.logger.error(`WhatsApp send failed: code=${errorCode ?? "none"} message=${errorMessage}`);

    const rateLimited = response.status === 429 || (errorCode !== undefined && RATE_LIMIT_CODES.has(errorCode));
    const refused = response.status >= 400 && response.status < 500;
    return {
      status: MessageStatus.FAILED,
      errorCode,
      errorMessage,
      failure: rateLimited ? "retryable" : refused ? "rejected" : "unknown",
    };
  }
}
