import { Module } from "@nestjs/common";
import { IntegrationsModule } from "../integrations/integrations.module";
import { LeadsModule } from "../leads/leads.module";
import { WhatsAppApiClient } from "./services/whatsapp-api.client";
import { WhatsAppInboundService } from "./services/whatsapp-inbound.service";
import { WhatsAppController } from "./whatsapp.controller";
import { WhatsAppService } from "./whatsapp.service";

@Module({
  imports: [IntegrationsModule, LeadsModule],
  controllers: [WhatsAppController],
  providers: [WhatsAppService, WhatsAppInboundService, WhatsAppApiClient],
  exports: [WhatsAppService],
})
export class WhatsAppModule {}
