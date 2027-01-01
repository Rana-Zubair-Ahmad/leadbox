import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger } from "@nestjs/common";
import { Job, UnrecoverableError } from "bullmq";
import { IntegrationsService } from "../../integrations/integrations.service";
import { WhatsAppInboundService } from "../services/whatsapp-inbound.service";
import { WhatsAppReplyQueue } from "../services/whatsapp-reply.queue";
import { InboundMessageJob } from "../utils/webhook-payload";
import { WHATSAPP_INBOUND_QUEUE } from "../whatsapp.constants";

/** Saves each customer message with its lead, then schedules the reply. Every step can be repeated safely. */
@Processor(WHATSAPP_INBOUND_QUEUE, { concurrency: 4 })
export class WhatsAppInboundProcessor extends WorkerHost {
  private readonly logger = new Logger(WhatsAppInboundProcessor.name);

  constructor(
    private readonly integrations: IntegrationsService,
    private readonly inbound: WhatsAppInboundService,
    private readonly replies: WhatsAppReplyQueue,
  ) {
    super();
  }

  async process(job: Job<InboundMessageJob>): Promise<{ messageId: string }> {
    const { phoneNumberId, businessPhone, externalId, from, contactName, type, body, mediaMimeType, sentAt } = job.data;
    const organizationId = await this.integrations.findOrganizationByPhoneNumberId(phoneNumberId);
    if (!organizationId) {
      this.logger.error(`No organization is connected to WhatsApp number id ${phoneNumberId}; message not saved`);
      throw new UnrecoverableError("No organization for this WhatsApp number");
    }

    const message = await this.inbound.processInbound({
      organizationId,
      // Meta sends digits without "+"; store the international form used everywhere else.
      from: `+${from.replace(/\D/g, "")}`,
      to: businessPhone ? `+${businessPhone.replace(/\D/g, "")}` : phoneNumberId,
      body,
      externalId,
      contactName,
      type,
      mediaMimeType,
      sentAt: sentAt ? new Date(sentAt) : undefined,
    });
    await this.replies.enqueue(organizationId, message);
    return { messageId: message._id.toString() };
  }
}
