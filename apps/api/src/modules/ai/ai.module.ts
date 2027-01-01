import { Module } from "@nestjs/common";
import { BullModule } from "@nestjs/bullmq";
import { LeadsModule } from "../leads/leads.module";
import { TasksModule } from "../tasks/tasks.module";
import { LEAD_SCORING_QUEUE, REPLY_AGENT } from "./ai.constants";
import { AiController } from "./ai.controller";
import { AssistantController } from "./assistant/assistant.controller";
import { AssistantService } from "./assistant/assistant.service";
import { AssistantToolbox } from "./assistant/assistant-toolbox.service";
import {
  assistantClientProvider,
  assistantModelProvider,
  intentClassifierProvider,
  leadExtractorProvider,
  replyAgentProvider,
} from "./intent-classifier.provider";
import { LeadExtractionController } from "./lead-extraction.controller";
import { LeadExtractionService } from "./lead-extraction.service";
import { LeadScoringProcessor } from "./lead-scoring.processor";
import { LeadScoringQueue } from "./lead-scoring.queue";
import { LeadScoringService } from "./lead-scoring.service";

/** AI features: lead intent scoring, the pasted-chat lead extractor, and the in-app assistant with tools. */
@Module({
  imports: [BullModule.registerQueue({ name: LEAD_SCORING_QUEUE }), LeadsModule, TasksModule],
  controllers: [AiController, LeadExtractionController, AssistantController],
  providers: [
    intentClassifierProvider,
    leadExtractorProvider,
    replyAgentProvider,
    LeadScoringService,
    LeadScoringQueue,
    LeadScoringProcessor,
    LeadExtractionService,
    assistantClientProvider,
    assistantModelProvider,
    AssistantToolbox,
    AssistantService,
  ],
  exports: [LeadScoringQueue, LeadScoringService, LeadExtractionService, REPLY_AGENT],
})
export class AiModule {}
