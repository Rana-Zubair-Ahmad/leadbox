import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger, NotFoundException } from "@nestjs/common";
import { Job, UnrecoverableError } from "bullmq";
import { LEAD_SCORING_QUEUE } from "./ai.constants";
import { IntentClassificationError } from "./intent/intent.types";
import { LeadScoringJobData } from "./lead-scoring.queue";
import { LeadScoringService } from "./lead-scoring.service";

/** Background worker that scores leads. Network/rate-limit errors are retried; bad input is not. */
@Processor(LEAD_SCORING_QUEUE, { concurrency: 4 })
export class LeadScoringProcessor extends WorkerHost {
  private readonly logger = new Logger(LeadScoringProcessor.name);

  constructor(private readonly scoring: LeadScoringService) {
    super();
  }

  async process(job: Job<LeadScoringJobData>): Promise<{ label: string; score: number }> {
    const { organizationId, leadId } = job.data;
    try {
      const intent = await this.scoring.scoreLead(organizationId, leadId);
      return { label: intent.label, score: intent.score };
    } catch (err) {
      if (err instanceof IntentClassificationError || err instanceof NotFoundException) {
        // Retrying will not help: the conversation or the model's answer is the problem.
        this.logger.warn(`Skipping lead ${leadId}: ${err.message}`);
        throw new UnrecoverableError(err.message);
      }
      throw err; // Transient (network, 429, 5xx) — BullMQ retries with backoff.
    }
  }
}
