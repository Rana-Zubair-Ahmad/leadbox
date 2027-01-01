import { ForbiddenException, Injectable, Logger, ServiceUnavailableException } from "@nestjs/common";
import { InjectQueue } from "@nestjs/bullmq";
import { ConfigService } from "@nestjs/config";
import { Queue } from "bullmq";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { InboundMessageJob, MessageStatusJob, parseWebhookPayload } from "../utils/webhook-payload";
import { JOB_RETENTION, WHATSAPP_INBOUND_QUEUE, WHATSAPP_STATUS_QUEUE } from "../whatsapp.constants";

const ENQUEUE_TIMEOUT_MS = 5_000;

/** Checks that webhook calls come from Meta and hands the events to BullMQ. Does no other work. */
@Injectable()
export class WhatsAppWebhookService {
  private readonly logger = new Logger(WhatsAppWebhookService.name);

  constructor(
    private readonly config: ConfigService,
    @InjectQueue(WHATSAPP_INBOUND_QUEUE) private readonly inboundQueue: Queue<InboundMessageJob>,
    @InjectQueue(WHATSAPP_STATUS_QUEUE) private readonly statusQueue: Queue<MessageStatusJob>,
  ) {}

  /** Returns the challenge when Meta's verification request is valid; otherwise 403. */
  verifySubscription(mode?: string, token?: string, challenge?: string): string {
    const expected =
      this.config.get<string>("WHATSAPP_VERIFY_TOKEN") || this.config.get<string>("WHATSAPP_WEBHOOK_VERIFY_TOKEN");
    if (!expected) this.logger.error("WHATSAPP_VERIFY_TOKEN is not set: webhook verification is refused");
    const valid = expected && typeof token === "string" && safeEqual(token, expected);
    if (mode !== "subscribe" || !valid || typeof challenge !== "string") {
      throw new ForbiddenException("Invalid verify token");
    }
    return challenge;
  }

  /** HMAC SHA-256 of the raw body with the app secret. A missing secret refuses every call. */
  verifySignature(rawBody?: Buffer, signature?: string | string[]): void {
    const secret = this.config.get<string>("WHATSAPP_APP_SECRET");
    if (!secret) {
      this.logger.error("WHATSAPP_APP_SECRET is not set: webhook events are refused");
      throw new ForbiddenException("Invalid webhook signature");
    }
    if (!rawBody || typeof signature !== "string") throw new ForbiddenException("Missing webhook signature");

    const expected = `sha256=${createHmac("sha256", secret).update(rawBody).digest("hex")}`;
    if (!safeEqual(signature, expected)) throw new ForbiddenException("Invalid webhook signature");
  }

  async enqueue(payload: unknown): Promise<void> {
    const { messages, statuses, skipped } = parseWebhookPayload(payload);
    if (skipped) this.logger.warn(`Skipped ${skipped} webhook message(s) without an id or phone number`);

    const work = Promise.all([
      messages.length &&
        this.inboundQueue.addBulk(
          messages.map((data) => ({
            name: "inbound-message",
            data,
            opts: {
              jobId: `message-${data.externalId}`,
              attempts: 5,
              backoff: { type: "exponential", delay: 2_000 },
              ...JOB_RETENTION,
            },
          })),
        ),
      statuses.length &&
        this.statusQueue.addBulk(
          statuses.map((data) => ({
            name: "message-status",
            data,
            opts: {
              jobId: `status-${data.externalId}-${data.status}`,
              attempts: 5,
              backoff: { type: "exponential", delay: 2_000 },
              ...JOB_RETENTION,
            },
          })),
        ),
    ]);

    // With Redis down the add would wait forever. A 503 makes Meta deliver the event again later.
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("queue timeout")), ENQUEUE_TIMEOUT_MS);
    });
    try {
      await Promise.race([work, timeout]);
    } catch (err) {
      work.catch(() => undefined);
      this.logger.error(`Could not queue webhook events: ${(err as Error).message}`);
      throw new ServiceUnavailableException("Could not queue events");
    } finally {
      clearTimeout(timer);
    }
  }
}

/** Constant-time comparison; hashing first hides the length as well. */
function safeEqual(a: string, b: string): boolean {
  const digest = (v: string) => createHash("sha256").update(v).digest();
  return timingSafeEqual(digest(a), digest(b));
}
