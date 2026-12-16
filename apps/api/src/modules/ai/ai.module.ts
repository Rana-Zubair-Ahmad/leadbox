import { Module } from "@nestjs/common";
import { BullModule } from "@nestjs/bullmq";
import { LeadsModule } from "../leads/leads.module";
import { LEAD_SCORING_QUEUE } from "./ai.constants";
import { AiController } from "./ai.controller";
import { intentClassifierProvider, leadExtractorProvider } from "./intent-classifier.provider";
import { LeadExtractionController } from "./lead-extraction.controller";
import { LeadExtractionService } from "./lead-extraction.service";
import { LeadScoringProcessor } from "./lead-scoring.processor";
import { LeadScoringQueue } from "./lead-scoring.queue";
import { LeadScoringService } from "./lead-scoring.service";

/** AI features: lead intent scoring from WhatsApp conversations, and the pasted-chat lead extractor. */
@Module({
  imports: [BullModule.registerQueue({ name: LEAD_SCORING_QUEUE }), LeadsModule],
  controllers: [AiController, LeadExtractionController],
  providers: [
    intentClassifierProvider,
    leadExtractorProvider,
    LeadScoringService,
    LeadScoringQueue,
    LeadScoringProcessor,
    LeadExtractionService,
  ],
  exports: [LeadScoringQueue, LeadScoringService],
})
export class AiModule {}
