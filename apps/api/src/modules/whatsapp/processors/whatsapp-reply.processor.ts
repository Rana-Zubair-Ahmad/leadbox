import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger } from "@nestjs/common";
import { Job, UnrecoverableError } from "bullmq";
import { IntentClassificationError } from "../../ai/intent/intent.types";
import { WhatsAppReplyJob } from "../services/whatsapp-reply.queue";
import { WhatsAppReplyService } from "../services/whatsapp-reply.service";
import { WHATSAPP_REPLY_QUEUE } from "../whatsapp.constants";

/** Writes and sends automatic replies, away from the webhook so a slow AI call never delays saving messages. */
@Processor(WHATSAPP_REPLY_QUEUE, { concurrency: 4 })
export class WhatsAppReplyProcessor extends WorkerHost {
  private readonly logger = new Logger(WhatsAppReplyProcessor.name);

  constructor(private readonly replies: WhatsAppReplyService) {
    super();
  }

  async process(job: Job<WhatsAppReplyJob>): Promise<{ outcome: string }> {
    const { organizationId, messageId } = job.data;
    const lastAttempt = job.attemptsMade + 1 >= (job.opts.attempts ?? 1);
    try {
      const outcome = await this.replies.replyTo(organizationId, messageId, lastAttempt);
      this.logger.log(`Reply to message ${messageId}: ${outcome}`);
      return { outcome };
    } catch (err) {
      if (err instanceof IntentClassificationError) {
        this.logger.warn(`No automatic reply to message ${messageId}: ${err.message}`);
        throw new UnrecoverableError(err.message);
      }
      throw err; // Transient (network, 429, 5xx): BullMQ retries with backoff.
    }
  }
}
