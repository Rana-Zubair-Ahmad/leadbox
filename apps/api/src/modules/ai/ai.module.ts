import { Module } from "@nestjs/common";
import { BullModule } from "@nestjs/bullmq";
import { LeadsModule } from "../leads/leads.module";
import { LEAD_SCORING_QUEUE } from "./ai.constants";
import { AiController } from "./ai.controller";
import { intentClassifierProvider } from "./intent-classifier.provider";
import { LeadScoringProcessor } from "./lead-scoring.processor";
import { LeadScoringQueue } from "./lead-scoring.queue";
import { LeadScoringService } from "./lead-scoring.service";

/** AI features. Today: lead intent scoring from WhatsApp conversations. */
@Module({
  imports: [BullModule.registerQueue({ name: LEAD_SCORING_QUEUE }), LeadsModule],
  controllers: [AiController],
  providers: [intentClassifierProvider, LeadScoringService, LeadScoringQueue, LeadScoringProcessor],
  exports: [LeadScoringQueue, LeadScoringService],
})
export class AiModule {}
