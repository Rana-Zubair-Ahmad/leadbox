import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger } from "@nestjs/common";
import { MessageStatus } from "@leadbox/shared";
import { Job } from "bullmq";
import { IntegrationsService } from "../../integrations/integrations.service";
import { WhatsAppInboundService } from "../services/whatsapp-inbound.service";
import { MessageStatusJob } from "../utils/webhook-payload";
import { WHATSAPP_STATUS_QUEUE } from "../whatsapp.constants";

/** Applies sent / delivered / read / failed updates to outbound messages. */
@Processor(WHATSAPP_STATUS_QUEUE, { concurrency: 4 })
export class WhatsAppStatusProcessor extends WorkerHost {
  private readonly logger = new Logger(WhatsAppStatusProcessor.name);

  constructor(
    private readonly integrations: IntegrationsService,
    private readonly inbound: WhatsAppInboundService,
  ) {
    super();
  }

  async process(job: Job<MessageStatusJob>): Promise<{ applied: boolean }> {
    const { phoneNumberId, externalId, status, at, errorCode, errorMessage } = job.data;
    if (status === MessageStatus.FAILED) {
      this.logger.error(`WhatsApp delivery failed: code=${errorCode ?? "none"} message=${errorMessage ?? "none"}`);
    }
    const organizationId = await this.integrations.findOrganizationByPhoneNumberId(phoneNumberId);
    if (!organizationId) return { applied: false };

    const found = await this.inbound.updateMessageStatus(organizationId, externalId, status, {
      at: at ? new Date(at) : undefined,
      errorCode,
      errorMessage,
    });
    // The update can overtake saving the sent message: try again shortly. After the last try it
    // belongs to a message LeadBox did not send.
    if (!found && job.attemptsMade + 1 < (job.opts.attempts ?? 1)) throw new Error("Message not saved yet");
    return { applied: found };
  }
}
