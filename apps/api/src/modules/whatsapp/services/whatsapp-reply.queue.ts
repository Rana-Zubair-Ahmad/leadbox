import { Inject, Injectable } from "@nestjs/common";
import { InjectQueue } from "@nestjs/bullmq";
import { Queue } from "bullmq";
import { REPLY_AGENT } from "../../ai/ai.constants";
import { ReplyAgent } from "../../ai/reply/reply.types";
import { WhatsAppMessageDocument } from "../../../database/schemas/whatsapp-message.schema";
import { JOB_RETENTION, REPLYABLE_TYPES, WHATSAPP_REPLY_QUEUE } from "../whatsapp.constants";

export interface WhatsAppReplyJob {
  organizationId: string;
  messageId: string;
}

/** Wait this long before answering, so several short messages in a row get one reply. */
const REPLY_DELAY_MS = 4_000;

/** Schedules the automatic reply to a saved inbound message. Safe to call twice for the same message. */
@Injectable()
export class WhatsAppReplyQueue {
  constructor(
    @InjectQueue(WHATSAPP_REPLY_QUEUE) private readonly queue: Queue<WhatsAppReplyJob>,
    @Inject(REPLY_AGENT) private readonly agent: ReplyAgent | null,
  ) {}

  async enqueue(organizationId: string, message: WhatsAppMessageDocument): Promise<void> {
    if (!this.agent || !message.externalId || !REPLYABLE_TYPES.includes(message.type)) return;
    const messageId = message._id.toString();
    await this.queue.add(
      "reply",
      { organizationId, messageId },
      {
        jobId: `reply-${messageId}`,
        delay: REPLY_DELAY_MS,
        attempts: 5,
        backoff: { type: "exponential", delay: 5_000 },
        ...JOB_RETENTION,
      },
    );
  }
}
