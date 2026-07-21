import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { InjectQueue } from "@nestjs/bullmq";
import { Queue } from "bullmq";
import { REMINDERS_QUEUE } from "./jobs.constants";

/** Schedules recurring background jobs on startup. */
@Injectable()
export class JobsSchedulerService implements OnModuleInit {
  private readonly logger = new Logger(JobsSchedulerService.name);

  constructor(@InjectQueue(REMINDERS_QUEUE) private readonly remindersQueue: Queue) {}

  async onModuleInit() {
    await this.remindersQueue.add(
      "process-due",
      {},
      {
        repeat: { every: 60_000 },
        removeOnComplete: 100,
        removeOnFail: 50,
        jobId: "reminders-process-due",
      },
    );
    this.logger.log("Scheduled reminders worker (every 60s)");
  }
}
