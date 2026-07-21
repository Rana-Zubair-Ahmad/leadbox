import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { ConfigService } from "@nestjs/config";
import { RequestUser } from "@leadbox/shared";
import { createHmac, timingSafeEqual } from "node:crypto";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { RequirePermissions } from "../../common/decorators/require-permissions.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { PermissionsGuard } from "../../common/guards/permissions.guard";
import { TenantGuard } from "../../common/guards/tenant.guard";
import {
  SendWhatsAppMessageDto,
  SimulateInboundDto,
  WhatsAppConversationSummaryDto,
  WhatsAppMessageSummaryDto,
} from "./dto/whatsapp.dto";
import { WhatsAppInboundService } from "./services/whatsapp-inbound.service";
import { WhatsAppService } from "./whatsapp.service";
import { Request } from "express";
import { MessageStatus } from "@leadbox/shared";

@ApiTags("WhatsApp")
@Controller("whatsapp")
export class WhatsAppController {
  constructor(
    private readonly whatsappService: WhatsAppService,
    private readonly inboundService: WhatsAppInboundService,
    private readonly config: ConfigService,
  ) {}

  @Get("conversations")
  @UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
  @RequirePermissions("leads:read")
  @ApiBearerAuth()
  @ApiOperation({ summary: "List WhatsApp conversations" })
  @ApiResponse({ status: 200, type: [WhatsAppConversationSummaryDto] })
  listConversations(@CurrentUser() user: RequestUser): Promise<WhatsAppConversationSummaryDto[]> {
    return this.whatsappService.listConversations(user.organizationId);
  }

  @Get("conversations/:leadId/messages")
  @UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
  @RequirePermissions("leads:read")
  @ApiBearerAuth()
  @ApiOperation({ summary: "List messages for a lead conversation" })
  @ApiResponse({ status: 200, type: [WhatsAppMessageSummaryDto] })
  listMessages(
    @CurrentUser() user: RequestUser,
    @Param("leadId") leadId: string,
  ): Promise<WhatsAppMessageSummaryDto[]> {
    return this.whatsappService.listMessages(user.organizationId, leadId);
  }

  @Post("messages")
  @UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
  @RequirePermissions("leads:write")
  @ApiBearerAuth()
  @ApiOperation({ summary: "Send a WhatsApp message to a lead" })
  @ApiResponse({ status: 201, type: WhatsAppMessageSummaryDto })
  sendMessage(
    @CurrentUser() user: RequestUser,
    @Body() dto: SendWhatsAppMessageDto,
  ): Promise<WhatsAppMessageSummaryDto> {
    return this.whatsappService.sendMessage(user.organizationId, user.sub, dto);
  }

  @Post("dev/simulate-inbound")
  @UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
  @RequirePermissions("integrations:write")
  @ApiBearerAuth()
  @ApiOperation({ summary: "Simulate an inbound WhatsApp message (development)" })
  @ApiResponse({ status: 201, type: WhatsAppMessageSummaryDto })
  simulateInbound(
    @CurrentUser() user: RequestUser,
    @Body() dto: SimulateInboundDto,
  ): Promise<WhatsAppMessageSummaryDto> {
    if (this.config.get<string>("NODE_ENV") === "production") {
      throw new ForbiddenException("Simulation is disabled in production");
    }
    return this.whatsappService.simulateInbound(
      user.organizationId,
      dto.from,
      dto.body,
      dto.contactName,
    );
  }

  @Get("webhook")
  @ApiOperation({ summary: "Meta webhook verification" })
  verifyWebhook(
    @Query("hub.mode") mode: string,
    @Query("hub.verify_token") token: string,
    @Query("hub.challenge") challenge: string,
  ): string {
    const verifyToken = this.config.get<string>("WHATSAPP_WEBHOOK_VERIFY_TOKEN", "leadbox-dev");
    if (mode === "subscribe" && token === verifyToken) {
      return challenge;
    }
    throw new ForbiddenException("Invalid verify token");
  }

  @Post("webhook")
  @ApiOperation({ summary: "Meta webhook for inbound messages and status updates" })
  async handleWebhook(@Req() req: Request & { rawBody?: Buffer }, @Body() body: MetaWebhookPayload): Promise<{ success: boolean }> {
    this.verifySignature(req);

    if (body.object !== "whatsapp_business_account") {
      return { success: true };
    }

    for (const entry of body.entry ?? []) {
      for (const change of entry.changes ?? []) {
        const value = change.value;
        if (!value?.metadata?.phone_number_id) continue;

        const organizationId = await this.inboundService.findOrganizationByPhoneNumberId(
          value.metadata.phone_number_id,
        );
        if (!organizationId) continue;

        const businessPhone = value.metadata.display_phone_number ?? "";

        for (const message of value.messages ?? []) {
          const contact = value.contacts?.find((c) => c.wa_id === message.from);
          const bodyText =
            message.text?.body ??
            message.button?.text ??
            (message.type === "text" ? "" : `[${message.type}]`);

          if (!bodyText) continue;

          await this.inboundService.processInbound({
            organizationId,
            from: message.from,
            to: businessPhone,
            body: bodyText,
            externalId: message.id,
            contactName: contact?.profile?.name,
          });
        }

        for (const status of value.statuses ?? []) {
          const mapped = mapMetaStatus(status.status);
          if (mapped && status.id) {
            await this.inboundService.updateMessageStatus(organizationId, status.id, mapped);
          }
        }
      }
    }

    return { success: true };
  }

  private verifySignature(req: Request & { rawBody?: Buffer }): void {
    const secret = this.config.get<string>("WHATSAPP_APP_SECRET");
    if (!secret) return;

    const rawSignature = req.headers["x-hub-signature-256"];
    const signature = Array.isArray(rawSignature) ? rawSignature[0] : rawSignature;
    if (!signature || !req.rawBody) {
      throw new ForbiddenException("Missing webhook signature");
    }

    const expected = `sha256=${createHmac("sha256", secret).update(req.rawBody).digest("hex")}`;
    const sigBuffer = Buffer.from(signature);
    const expBuffer = Buffer.from(expected);
    if (sigBuffer.length !== expBuffer.length || !timingSafeEqual(sigBuffer, expBuffer)) {
      throw new ForbiddenException("Invalid webhook signature");
    }
  }
}

interface MetaWebhookPayload {
  object?: string;
  entry?: Array<{
    changes?: Array<{
      value?: {
        metadata?: { phone_number_id?: string; display_phone_number?: string };
        messages?: Array<{
          id: string;
          from: string;
          type: string;
          text?: { body: string };
          button?: { text: string };
        }>;
        contacts?: Array<{ wa_id: string; profile?: { name: string } }>;
        statuses?: Array<{ id: string; status: string }>;
      };
    }>;
  }>;
}

function mapMetaStatus(status: string): MessageStatus | null {
  switch (status) {
    case "sent": return MessageStatus.SENT;
    case "delivered": return MessageStatus.DELIVERED;
    case "read": return MessageStatus.READ;
    case "failed": return MessageStatus.FAILED;
    default: return null;
  }
}
