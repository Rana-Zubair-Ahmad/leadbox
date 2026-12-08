import { Injectable, Logger } from "@nestjs/common";
import { InjectQueue } from "@nestjs/bullmq";
import { ConfigService } from "@nestjs/config";
import { Queue } from "bullmq";
import { LEAD_SCORING_QUEUE } from "./ai.constants";
import { LeadScoringService } from "./lead-scoring.service";

export interface LeadScoringJobData {
  organizationId: string;
  leadId: string;
}

/**
 * Schedules intent scoring after inbound messages.
 *
 * Debounce: customers often send several short messages in a row ("hi", "price?",
 * "for 10 marla"). The job is delayed and keyed by lead, so a burst of messages
 * produces one AI call that sees all of them — instead of one call per message.
 */
@Injectable()
export class LeadScoringQueue {
  private readonly logger = new Logger(LeadScoringQueue.name);
  private readonly debounceMs: number;

  constructor(
    @InjectQueue(LEAD_SCORING_QUEUE) private readonly queue: Queue<LeadScoringJobData>,
    private readonly scoring: LeadScoringService,
    config: ConfigService,
  ) {
    this.debounceMs = Number(config.get("AI_INTENT_DEBOUNCE_MS", 15_000));
  }

  async enqueue(organizationId: string, leadId: string): Promise<void> {
    if (!this.scoring.enabled) return;
    try {
      // Same jobId while a job is waiting → BullMQ ignores the duplicate (that is the debounce).
      await this.queue.add(
        "score-lead",
        { organizationId, leadId },
        {
          jobId: `score-${organizationId}-${leadId}`,
          delay: this.debounceMs,
          attempts: 3,
          backoff: { type: "exponential", delay: 5_000 },
          // Remove finished jobs so the jobId is free for the next burst of messages.
          removeOnComplete: true,
          removeOnFail: true,
        },
      );
    } catch (err) {
      // Scoring is a nice-to-have: never let it break message intake.
      this.logger.warn(`Could not enqueue scoring for lead ${leadId}: ${(err as Error).message}`);
    }
  }
}
