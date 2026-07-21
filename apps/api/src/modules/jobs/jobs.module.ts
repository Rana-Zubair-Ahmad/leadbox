import { Module } from "@nestjs/common";
import { BullModule } from "@nestjs/bullmq";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { TasksModule } from "../tasks/tasks.module";
import { REMINDERS_QUEUE } from "./jobs.constants";
import { RemindersProcessor } from "./reminders.processor";
import { JobsSchedulerService } from "./jobs-scheduler.service";

@Module({
  imports: [
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const url = new URL(config.get<string>("REDIS_URL", "redis://localhost:6379"));
        return {
          connection: {
            host: url.hostname,
            port: Number(url.port || 6379),
            password: url.password || undefined,
            maxRetriesPerRequest: null,
          },
        };
      },
    }),
    BullModule.registerQueue({ name: REMINDERS_QUEUE }),
    TasksModule,
  ],
  providers: [RemindersProcessor, JobsSchedulerService],
})
export class JobsModule {}
