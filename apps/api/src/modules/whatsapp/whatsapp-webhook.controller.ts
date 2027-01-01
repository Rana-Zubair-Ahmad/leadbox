import { Body, Controller, Get, HttpCode, Post, Query, RawBodyRequest, Req, Res } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Request, Response } from "express";
import { WHATSAPP_WEBHOOK_PATH } from "../../config/http.config";
import { WhatsAppWebhookService } from "./services/whatsapp-webhook.service";

/** Public endpoint called by Meta: no user login, protected by the verify token and the payload signature. */
@ApiTags("WhatsApp")
@Controller(WHATSAPP_WEBHOOK_PATH)
export class WhatsAppWebhookController {
  constructor(private readonly webhook: WhatsAppWebhookService) {}

  @Get()
  @ApiOperation({ summary: "Meta webhook verification" })
  verify(
    @Res({ passthrough: true }) res: Response,
    @Query("hub.mode") mode?: string,
    @Query("hub.verify_token") token?: string,
    @Query("hub.challenge") challenge?: string,
  ): string {
    const answer = this.webhook.verifySubscription(mode, token, challenge);
    // Plain text, never HTML: the challenge comes from the query string.
    res.type("text/plain");
    return answer;
  }

  @Post()
  @HttpCode(200)
  @ApiOperation({ summary: "Meta webhook for inbound messages and status updates" })
  async receive(@Req() req: RawBodyRequest<Request>, @Body() payload: unknown): Promise<{ success: true }> {
    this.webhook.verifySignature(req.rawBody, req.headers["x-hub-signature-256"]);
    await this.webhook.enqueue(payload);
    return { success: true };
  }
}
