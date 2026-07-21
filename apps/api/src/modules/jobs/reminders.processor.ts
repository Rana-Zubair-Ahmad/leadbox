import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger } from "@nestjs/common";
import { Job } from "bullmq";
import { RemindersService } from "../tasks/reminders.service";
import { REMINDERS_QUEUE } from "./jobs.constants";

@Processor(REMINDERS_QUEUE)
export class RemindersProcessor extends WorkerHost {
  private readonly logger = new Logger(RemindersProcessor.name);

  constructor(private readonly remindersService: RemindersService) {
    super();
  }

  async process(job: Job): Promise<{ processed: number }> {
    this.logger.debug(`Processing reminder job ${job.id}`);
    const processed = await this.remindersService.processAllDueReminders();
    if (processed > 0) {
      this.logger.log(`Delivered ${processed} due reminder(s)`);
    }
    return { processed };
  }
}
