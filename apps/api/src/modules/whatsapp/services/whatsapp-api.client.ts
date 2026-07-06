import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { MessageStatus } from "@leadbox/shared";

export interface SendTextMessageParams {
  accessToken: string;
  phoneNumberId: string;
  to: string;
  body: string;
}

export interface SendTextMessageResult {
  externalId?: string;
  status: MessageStatus;
}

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
    this.apiVersion = config.get<string>("WHATSAPP_API_VERSION", "v21.0");
    this.devMode = config.get<string>("WHATSAPP_DEV_MODE", "false") === "true";
  }

  isDevToken(accessToken: string): boolean {
    return this.devMode || accessToken === "dev" || accessToken.startsWith("dev:");
  }

  async sendTextMessage(params: SendTextMessageParams): Promise<SendTextMessageResult> {
    if (this.isDevToken(params.accessToken)) {
      this.logger.debug(`[dev] WhatsApp message to ${params.to}: ${params.body.slice(0, 80)}`);
      return {
        externalId: `dev-${Date.now()}`,
        status: MessageStatus.SENT,
      };
    }

    const to = params.to.replace(/\D/g, "");
    const url = `https://graph.facebook.com/${this.apiVersion}/${params.phoneNumberId}/messages`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to,
        type: "text",
        text: { body: params.body },
      }),
    });

    const data = (await response.json().catch(() => ({}))) as {
      messages?: Array<{ id: string }>;
      error?: { message: string };
    };

    if (!response.ok) {
      const message = data.error?.message ?? "WhatsApp API request failed";
      this.logger.error(message);
      return { status: MessageStatus.FAILED };
    }

    return {
      externalId: data.messages?.[0]?.id,
      status: MessageStatus.SENT,
    };
  }
}
