import { Module } from "@nestjs/common";
import { BullModule } from "@nestjs/bullmq";
import { AiModule } from "../ai/ai.module";
import { IntegrationsModule } from "../integrations/integrations.module";
import { LeadsModule } from "../leads/leads.module";
import { TemplatesModule } from "../templates/templates.module";
import { WhatsAppInboundProcessor } from "./processors/whatsapp-inbound.processor";
import { WhatsAppReplyProcessor } from "./processors/whatsapp-reply.processor";
import { WhatsAppStatusProcessor } from "./processors/whatsapp-status.processor";
import { WhatsAppApiClient } from "./services/whatsapp-api.client";
import { WhatsAppInboundService } from "./services/whatsapp-inbound.service";
import { WhatsAppReplyQueue } from "./services/whatsapp-reply.queue";
import { WhatsAppReplyService } from "./services/whatsapp-reply.service";
import { WhatsAppWebhookService } from "./services/whatsapp-webhook.service";
import { WHATSAPP_INBOUND_QUEUE, WHATSAPP_REPLY_QUEUE, WHATSAPP_STATUS_QUEUE } from "./whatsapp.constants";
import { WhatsAppController } from "./whatsapp.controller";
import { WhatsAppService } from "./whatsapp.service";
import { WhatsAppWebhookController } from "./whatsapp-webhook.controller";

@Module({
  imports: [
    BullModule.registerQueue(
      { name: WHATSAPP_INBOUND_QUEUE },
      { name: WHATSAPP_STATUS_QUEUE },
      { name: WHATSAPP_REPLY_QUEUE },
    ),
    IntegrationsModule,
    LeadsModule,
    AiModule,
    TemplatesModule,
  ],
  controllers: [WhatsAppController, WhatsAppWebhookController],
  providers: [
    WhatsAppService,
    WhatsAppInboundService,
    WhatsAppApiClient,
    WhatsAppWebhookService,
    WhatsAppReplyQueue,
    WhatsAppReplyService,
    WhatsAppInboundProcessor,
    WhatsAppStatusProcessor,
    WhatsAppReplyProcessor,
  ],
  exports: [WhatsAppService],
})
export class WhatsAppModule {}
