import { Module } from "@nestjs/common";
import { TasksController } from "./tasks.controller";
import { RemindersController } from "./reminders.controller";
import { TasksService } from "./tasks.service";
import { RemindersService } from "./reminders.service";
import { TaskActivityService } from "./services/task-activity.service";

@Module({
  controllers: [TasksController, RemindersController],
  providers: [TasksService, RemindersService, TaskActivityService],
  exports: [TasksService, RemindersService],
})
export class TasksModule {}
